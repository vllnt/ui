import assert from "node:assert/strict";
import { test } from "node:test";

import {
  API_TABLE_END,
  API_TABLE_START,
  refreshApiTable,
  wrapApiTable,
} from "../packages/ui/scripts/lib/api-region.ts";
import { describeAccepted, parseMembers, readObjectType } from "../packages/ui/scripts/lib/component-source.ts";

test("parseMembers reads members that span lines and skips comments", () => {
  const block = `
  /** Doc with a ; and a , in it. */
  size?: "sm" | "md";
  // note: not a member
  variant?:
    | "a"
    | "b";
  getRowId?: (
    row: TData,
    index: number,
  ) => string;
  profile: {
    name: string;
    links: { href: string }[];
  };
  "aria-label"?: string
  onClose: () => void
  readonly id: string,
`;
  assert.deepEqual(parseMembers(block), [
    { name: "size", required: false, type: '"sm" | "md"' },
    { name: "variant", required: false, type: '"a" | "b"' },
    { name: "getRowId", required: false, type: "(row: TData, index: number) => string" },
    { name: "profile", required: true, type: "{ name: string; links: { href: string }[]; }" },
    { name: "aria-label", required: false, type: "string" },
    { name: "onClose", required: true, type: "() => void" },
    { name: "id", required: true, type: "string" },
  ]);
});

const TABLE = "| Prop | Type |\n| ---- | ---- |\n| `a` | `string` |";
const generated = (line) => line.startsWith("| Prop") || line.startsWith("| ---") || line.startsWith("| `a`");

function typeAfterEquals(source, name) {
  return readObjectType(source, source.indexOf(`type ${name} =`) + `type ${name} =`.length);
}

test("readObjectType reads a plain object literal", () => {
  const read = typeAfterEquals("type XProps = { a: string; b?: number };\nconst x = 1;", "XProps");
  assert.deepEqual(read, { body: " a: string; b?: number ", head: "", tail: "" });
});

test("readObjectType finds the own literal after a base type, outside the generics", () => {
  const source = [
    "export type DialogProps = Omit<",
    '  React.ComponentProps<typeof DialogRoot>,',
    '  "onOpenChange" | "defaultOpen"',
    "> & {",
    "  onOpenChange?: (open: boolean) => void;",
    "};",
  ].join("\n");
  const read = typeAfterEquals(source, "DialogProps");
  assert.match(read.body, /onOpenChange\?: \(open: boolean\) => void/);
  assert.match(read.head, /^Omit<[\s\S]*> &$/);
  assert.equal(read.tail, "");
});

test("readObjectType reads the bases after the literal too", () => {
  const source = "type BadgeProps = { dot?: boolean } & React.HTMLAttributes<HTMLSpanElement>;\nfunction Badge() {}";
  const read = typeAfterEquals(source, "BadgeProps");
  assert.equal(read.head, "");
  assert.equal(read.tail, "& React.HTMLAttributes<HTMLSpanElement>");
});

test("readObjectType ignores braces inside generics and aliases without a literal", () => {
  assert.equal(typeAfterEquals("type A = React.FC<{ a: string }>;\nconst b = { c: 1 };", "A"), undefined);
  assert.equal(typeAfterEquals('type B = "a" | "b";\nconst c = { d: 1 };', "B"), undefined);
  assert.equal(typeAfterEquals("type C = Foo\nconst d = { e: 1 };", "C"), undefined);
  assert.equal(typeAfterEquals("type D = (a: string) => void;", "D"), undefined);
});

test("describeAccepted names native elements, ui-sdk parts and props types, never a vendor", () => {
  assert.equal(
    describeAccepted('React.ComponentPropsWithoutRef<"div"> &'),
    "Also accepts all native `<div>` element props.",
  );
  assert.equal(
    describeAccepted('Omit<React.ComponentProps<typeof DialogRoot>, "defaultOpen"> &'),
    "Also accepts the other props of `DialogRoot`.",
  );
  assert.equal(
    describeAccepted("MaterialProps & React.HTMLAttributes<HTMLSpanElement>"),
    "Also accepts all native `HTMLSpanElement` attributes and the props of `MaterialProps`.",
  );
  assert.equal(describeAccepted("VariantProps<typeof badgeVariants>"), undefined);
  assert.equal(describeAccepted(""), undefined);
});

test("describeAccepted lists the keys of a Pick, which takes only those props", () => {
  assert.equal(
    describeAccepted('Pick<SiteHeaderProps, "brand" | "cta" | "items"> &'),
    "Also accepts the `brand`, `cta` and `items` props of `SiteHeaderProps`.",
  );
  assert.equal(
    describeAccepted('Pick<TutorialCompleteProps, "labels"> & React.ComponentPropsWithoutRef<"div">'),
    "Also accepts the `labels` prop of `TutorialCompleteProps` and all native `<div>` element props.",
  );
});

test("describeAccepted reads a long Pick that never closes in linear time", () => {
  const started = performance.now();
  assert.equal(describeAccepted(`Pick<A, "a"${'\t""'.repeat(3000)}`), undefined);
  assert.ok(performance.now() - started < 1000, "the Pick pattern backtracks");
});

const PAGE = (apiBody) => `# Card\n\n## API Reference\n\n<Controls />\n${apiBody}\n## Variants\n\nText.\n`;

test("refreshApiTable puts markers and the block after <Controls /> when nothing sat there", () => {
  const result = refreshApiTable(PAGE(""), TABLE, generated);
  assert.equal(result.changed, true);
  assert.equal(
    result.mdx,
    `# Card\n\n## API Reference\n\n<Controls />\n\n${wrapApiTable(TABLE)}\n\n## Variants\n\nText.\n`,
  );
});

test("refreshApiTable replaces generated tables and headings in a page without markers", () => {
  const old = "\n| Prop | Type |\n| ---- | ---- |\n| `a` | `number` |\n\n### Card.Item\n\n";
  const result = refreshApiTable(PAGE(old), TABLE, (line) => generated(line) || line.startsWith("| `a` | `number`"));
  assert.equal(result.changed, true);
  assert.ok(result.mdx.includes(`${API_TABLE_START}\n\n${TABLE}\n\n${API_TABLE_END}`));
  assert.doesNotMatch(result.mdx, /`number`|Card\.Item/);
});

test("refreshApiTable keeps every hand-written line: text, and table rows the generator did not write", () => {
  const prose = refreshApiTable(PAGE("\nEvery prop is optional.\n"), TABLE, generated);
  assert.match(prose.reason, /hand-written text.*Every prop is optional/);
  const headerOnly = (line) => line.startsWith("| Prop") || line.startsWith("| ---");
  const row = refreshApiTable(PAGE("\n| `a` | `string` | No | My own words |\n"), TABLE, headerOnly);
  assert.match(row.reason, /hand-written text/);
});

test("refreshApiTable only rewrites between the markers when they exist, and is idempotent", () => {
  const page = `# Card\n\n## API Reference\n\n<Controls />\n\n${wrapApiTable("old")}\n\nOwn note after the table.\n\n## Variants\n`;
  const first = refreshApiTable(page, TABLE, () => false);
  assert.equal(first.changed, true);
  assert.ok(first.mdx.includes("Own note after the table."));
  assert.ok(first.mdx.includes(TABLE));
  const second = refreshApiTable(first.mdx, TABLE, () => false);
  assert.equal(second.changed, false);
  assert.equal(second.mdx, first.mdx);
});

test("refreshApiTable leaves pages it cannot place alone", () => {
  assert.match(refreshApiTable("# Card\n", TABLE, generated).reason, /no `## API Reference`/);
  assert.match(refreshApiTable("## API Reference\n\nText only.\n", TABLE, generated).reason, /no `<Controls \/>`/);
  assert.match(
    refreshApiTable(`## API Reference\n\n<Controls />\n\n${API_TABLE_START}\n`, TABLE, generated).reason,
    /one start\/end pair/,
  );
});
