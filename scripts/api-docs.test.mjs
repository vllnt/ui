import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  API_PROPS_END,
  API_PROPS_START,
  API_TABLE_END,
  API_TABLE_START,
  refreshApiTable,
  refreshPropsLine,
  refreshTypeDefinitions,
  wrapApiTable,
} from "../packages/ui/scripts/lib/api-region.ts";
import {
  cvaVariantNames,
  describeAccepted,
  extractTypeBlock,
  parseMembers,
  parsePropsFromBlock,
  readObjectType,
  skipCommentOrString,
} from "../packages/ui/scripts/lib/component-source.ts";
import { closestExport, docsImportProblems, docsRootImports, importBlockNames } from "../packages/ui/scripts/lib/docs-imports.ts";
import { createTypeResolver } from "../packages/ui/scripts/lib/type-resolver.ts";
import { analyzeComponent, generateMdx, parameterType, refreshDocPage } from "../packages/ui/scripts/generate-docs.ts";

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
  assert.equal(describeAccepted(""), undefined);
});

test("describeAccepted names the variant props of a VariantProps<typeof …> base", () => {
  const names = (constant) => (constant === "itemVariants" ? ["size", "variant"] : constant === "groupVariants" ? ["orientation"] : []);
  assert.equal(
    describeAccepted('React.ComponentPropsWithoutRef<"div"> & VariantProps<typeof itemVariants>', names),
    "Also accepts all native `<div>` element props and the variant props `size` and `variant`.",
  );
  assert.equal(describeAccepted("VariantProps<typeof groupVariants>", names), "Also accepts the variant prop `orientation`.");
  // A wrapper function, not a cva call: no names to list, so the sentence names the function.
  assert.equal(describeAccepted("VariantProps<typeof badgeVariants>"), "Also accepts the variant props of `badgeVariants`.");

  const source = [
    'const other = cva("", { variants: { tone: { a: "x" } } });',
    "const itemVariants = /* @__PURE__ */ cva(\"flex\", {",
    '  variants: { size: { sm: "h-8" }, variant: { muted: "bg-muted" } },',
    "});",
    "const plainVariants = (options) => other(options);",
  ].join("\n");
  assert.deepEqual(cvaVariantNames(source, "itemVariants"), ["size", "variant"]);
  assert.deepEqual(cvaVariantNames(source, "plainVariants"), []);
  assert.deepEqual(cvaVariantNames(source, "missingVariants"), []);

  const api = (dir) => {
    const page = generatedPage(dir);
    return page.slice(page.indexOf(API_TABLE_START), page.indexOf(API_TABLE_END));
  };
  assert.match(api("atoms/button-group"), /^Also accepts all native `<div>` element props and the variant prop `orientation`\.$/m);
  assert.match(api("atoms/item"), /^Also accepts all native `<div>` element props and the variant props `size` and `variant`\.$/m);
  // KbdProps has an own object literal, so its sentence comes from the type list, not the alias path.
  assert.match(api("atoms/kbd"), /^Also accepts all native `<kbd>` element props and the variant props `size` and `variant`\.$/m);
});

test("describeAccepted leaves out a variant the props type declares as its own prop", () => {
  const api = generatedPage("atoms/severity-badge");
  assert.match(api, /^\| `level` \|/m);
  assert.match(api, /^Also accepts the other native `HTMLSpanElement` attributes and the variant prop `tone`\.$/m);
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

const PROPS_REGION = (line) => `${API_PROPS_START}\n\n${line}\n\n${API_PROPS_END}`;
const HAND_TABLE = "| Prop | Type | Description |\n| ---- | ---- | ----------- |\n| `a` | `string` | Written by hand |";

test("refreshPropsLine puts only the Props line after <Controls /> of a hand-written page, and keeps it", () => {
  const page = PAGE(`\n${HAND_TABLE}\n`);
  const placed = refreshPropsLine(page, "Props: `CardProps`");
  assert.equal(placed.mdx, PAGE(`\n${PROPS_REGION("Props: `CardProps`")}\n\n${HAND_TABLE}\n`));
  assert.equal(placed.changed, true);
  assert.deepEqual(refreshPropsLine(placed.mdx, "Props: `CardProps`"), { changed: false, mdx: placed.mdx });
  // The table refresh still sees hand-written text, so the descriptions stay.
  assert.match(refreshApiTable(placed.mdx, TABLE, generated).reason, /hand-written text/);
});

test("--api-only adds the api-props markers and Props line to a real hand-written page that has none", () => {
  const dir = "atoms/breadcrumb";
  const committed = readFileSync(new URL(`${dir}/breadcrumb.mdx`, COMPONENTS), "utf8");
  const region = `${PROPS_REGION("Props: `BreadcrumbProps`")}\n\n`;
  assert.ok(committed.includes(region));
  const component = analyzeComponent(new URL(dir, COMPONENTS).pathname, [], IMPORTABLE);
  const { mdx, reasons } = refreshDocPage(component, committed.replace(region, ""));
  assert.equal(mdx, committed);
  assert.match(reasons.join("; "), /hand-written text in the API Reference section/);
});

test("refreshPropsLine rewrites or removes the line between its markers and leaves other pages alone", () => {
  const marked = PAGE(`\n${PROPS_REGION("Props: `OldProps`")}\n\n${HAND_TABLE}\n`);
  assert.equal(refreshPropsLine(marked, "Props: `CardProps`").mdx, PAGE(`\n${PROPS_REGION("Props: `CardProps`")}\n\n${HAND_TABLE}\n`));
  assert.equal(refreshPropsLine(marked, "").mdx, PAGE(`\n${HAND_TABLE}\n`));
  // A page with api-table markers holds its Props line in that block.
  const tabled = PAGE(`\n${wrapApiTable(TABLE)}\n`);
  assert.deepEqual(refreshPropsLine(tabled, "Props: `CardProps`"), { changed: false, mdx: tabled });
  // No importable props type: nothing to add.
  assert.deepEqual(refreshPropsLine(PAGE(`\n${HAND_TABLE}\n`), ""), { changed: false, mdx: PAGE(`\n${HAND_TABLE}\n`) });
  assert.match(refreshPropsLine("## API Reference\n\nText only.\n", "Props: `CardProps`").reason, /no `<Controls \/>`/);
  assert.match(refreshPropsLine(`${marked}\n${API_PROPS_END}\n`, "Props: `CardProps`").reason, /one start\/end pair/);
});

const FIELDS = "| Field | Type |\n| ----- | ---- |";
const fieldRows = (line) => line.startsWith("| Field") || line.startsWith("| -----") || line.startsWith("| `");
const TYPES = (body) => `# Card\n\n## Type Definitions\n\n${body}\n\n## Variants\n\nText.\n`;
const TYPE = (name, field) => `### ${name}\n\n\`\`\`tsx\ntype ${name} = {\n  ${field}\n}\n\`\`\`\n\n${FIELDS}\n| \`${field.split(":")[0]}\` | \`${field.split(": ")[1]}\` |`;
const render = (types) => (names) =>
  names.some((name) => types[name]) ? `## Type Definitions\n\n${names.filter((name) => types[name]).map((name) => TYPE(name, types[name])).join("\n\n")}` : "";

test("refreshTypeDefinitions rewrites the documented types only, keeps the text around, and is idempotent", () => {
  // `Item` is stale (an entity, a type cut short); `Extra` is generated but the page never documented it.
  const page = TYPES(`${TYPE("Item", "render: () =&gt; void")}\n| \`href\` | \`React.ComponentType&lt;{\` |`);
  const fresh = render({ Extra: "id: string", Item: "render: () => void" });
  const first = refreshTypeDefinitions(page, fresh, fieldRows);
  assert.equal(first.changed, true);
  assert.equal(first.mdx, TYPES(TYPE("Item", "render: () => void")));
  assert.deepEqual(refreshTypeDefinitions(first.mdx, fresh, fieldRows), { changed: false, mdx: first.mdx });
});

test("refreshTypeDefinitions removes the section once none of its types is left, keeps the page end", () => {
  const page = `# Card\n\n## Type Definitions\n\n${TYPE("Gone", "a: string")}\n\n`;
  assert.equal(refreshTypeDefinitions(page, render({}), fieldRows).mdx, "# Card\n\n");
  const atEnd = `# Card\n\n## Type Definitions\n\n${TYPE("Item", "a: string")}\n\n`;
  assert.equal(refreshTypeDefinitions(atEnd, render({ Item: "a: number" }), fieldRows).mdx, `# Card\n\n## Type Definitions\n\n${TYPE("Item", "a: number")}\n\n`);
});

test("parseMembers keeps a member's own // comments, not comments on lines of their own", () => {
  const block = `
  // section note
  id: string; // stable key
  pricing?: {
    input?: number; // per 1M tokens
    output?: number; // per 1M tokens
  };
  name: string
`;
  assert.deepEqual(parseMembers(block), [
    { comment: "stable key", name: "id", required: true, type: "string" },
    { comment: "per 1M tokens", name: "pricing", required: false, type: "{ input?: number; output?: number; }" },
    { name: "name", required: true, type: "string" },
  ]);
});

test("refreshTypeDefinitions keeps a page whose type block has a comment the generator does not write", () => {
  const fresh = render({ Item: "a: string" });
  for (const block of [
    "```tsx\ntype Item = {\n  // why a is a string\n  a: string\n}\n```",
    "```tsx\ntype Item = {\n  a: string\n  /** doc */\n}\n```",
  ]) {
    const page = TYPES(`### Item\n\n${block}\n\n${FIELDS}\n| \`a\` | \`string\` |`);
    assert.match(refreshTypeDefinitions(page, fresh, fieldRows).reason, /hand-written code in the Type Definitions section/);
  }
  // The source has the field but no comment on it, so the comment is the page's own.
  assert.match(
    refreshTypeDefinitions(TYPES(TYPE("Item", "a: string // my note")), fresh, fieldRows).reason,
    /comment the source does not have in the Type Definitions section: a: string \/\/ my note/,
  );
});

test("refreshTypeDefinitions applies a changed source comment and a new type on a commented field", () => {
  const page = TYPES(TYPE("Item", "a: number // per 1M tokens"));
  for (const field of ["a: number // per 1K tokens", "a: { input?: number; } // per 1M tokens"]) {
    assert.equal(refreshTypeDefinitions(page, render({ Item: field }), fieldRows).mdx, TYPES(TYPE("Item", field)));
  }
});

test("refreshTypeDefinitions drops a commented field the source removed", () => {
  const page = TYPES("### Item\n\n```tsx\ntype Item = {\n  a: number // per 1M tokens\n  b: string\n}\n```");
  assert.equal(refreshTypeDefinitions(page, render({ Item: "b: string" }), fieldRows).mdx, TYPES(TYPE("Item", "b: string")));
});

test("refreshTypeDefinitions reads // inside quotes as part of the type, not a comment", () => {
  const page = TYPES(TYPE("Item", `href: "https://a.dev" | 'b://x'`));
  const field = `href: "https://b.dev" | \`c://\${string}\``;
  assert.equal(refreshTypeDefinitions(page, render({ Item: field }), fieldRows).mdx, TYPES(TYPE("Item", field)));
  // A comment after a quoted type is still a comment.
  assert.match(
    refreshTypeDefinitions(TYPES(TYPE("Item", `href: "https://a.dev" // mine`)), render({ Item: `href: "https://a.dev"` }), fieldRows).reason,
    /comment the source does not have/,
  );
});

test("refreshTypeDefinitions keeps a page whose field has a /* */ comment, which the generator never writes", () => {
  for (const [field, source] of [
    ["a: string /* note */", "a: string"],
    ["a: string /* note */", "a: string // per 1M tokens"],
    ["a: string /* note */ // per 1M tokens", "a: string // per 1M tokens"],
  ]) {
    const result = refreshTypeDefinitions(TYPES(TYPE("Item", field)), render({ Item: source }), fieldRows);
    assert.match(result.reason ?? "", /block comment the generator does not write/, field);
  }
  const quoted = `href: "a/*b" | 'c/*d'`;
  assert.equal(refreshTypeDefinitions(TYPES(TYPE("Item", quoted)), render({ Item: quoted }), fieldRows).changed, false);
  // A /* inside a // comment the generator copied is part of that comment.
  const copied = "a: string // per /* 1M */ tokens";
  assert.equal(refreshTypeDefinitions(TYPES(TYPE("Item", copied)), render({ Item: copied }), fieldRows).changed, false);
});

test("refreshTypeDefinitions writes and keeps the comments the generator copies from the source", () => {
  const fresh = render({ Item: "a: number // per 1M tokens" });
  const dropped = refreshTypeDefinitions(TYPES(TYPE("Item", "a: number")), fresh, fieldRows);
  assert.equal(dropped.mdx, TYPES(TYPE("Item", "a: number // per 1M tokens")));
  assert.deepEqual(refreshTypeDefinitions(dropped.mdx, fresh, fieldRows), { changed: false, mdx: dropped.mdx });
});

test("refreshTypeDefinitions leaves hand-written sections and pages without the section alone", () => {
  const fresh = render({ Item: "a: string" });
  assert.match(refreshTypeDefinitions(TYPES(`${TYPE("Item", "a: string")}\n\nUse it for lists.`), fresh, fieldRows).reason, /hand-written text.*Use it for lists/);
  assert.match(refreshTypeDefinitions(TYPES("```ts\nconst item = {}\n```"), fresh, fieldRows).reason, /hand-written code/);
  assert.match(refreshTypeDefinitions(TYPES(`${TYPE("Item", "a: string")}\n| \`a\` | \`string\` | My words |`), fresh, (line) => !line.includes("My words") && fieldRows(line)).reason, /hand-written text/);
  assert.deepEqual(refreshTypeDefinitions("# Card\n", fresh, fieldRows), { changed: false, mdx: "# Card\n" });
});

const IMPORT_PAGE = (code) => `# Quiz\n\n## Import\n\n\`\`\`tsx\n${code}\n\`\`\`\n`;
const EXPORTED = new Set(["MDXContent", "ProgressCard", "Quiz"]);

test("docs import check reads the name before `as`, so an alias import passes", () => {
  assert.deepEqual(docsRootImports(IMPORT_PAGE("import { Quiz as MyQuiz } from '@vllnt/ui'")), ["Quiz"]);
  assert.deepEqual(docsImportProblems("quiz.mdx", IMPORT_PAGE("import { Quiz as MyQuiz } from '@vllnt/ui'"), EXPORTED), []);
});

test("docs import check reads double-quoted imports and skips type-only and subpath imports", () => {
  const page = IMPORT_PAGE(
    [
      'import { Bogus } from "@vllnt/ui"',
      "import type { TypeOnly } from '@vllnt/ui'",
      "import { type AlsoType, Quiz } from '@vllnt/ui'",
      'import { Subpath } from "@vllnt/ui/quiz"',
    ].join("\n"),
  );
  assert.deepEqual(docsRootImports(page), ["Bogus", "Quiz"]);
  const problems = docsImportProblems("quiz.mdx", page, EXPORTED);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /quiz\.mdx: imports Bogus, which @vllnt\/ui does not export/);
});

test("docs import check suggests the export spelled the same apart from case", () => {
  assert.equal(closestExport("MdxContent", EXPORTED), "MDXContent");
  assert.equal(closestExport("Nothing", EXPORTED), undefined);
  assert.deepEqual(docsImportProblems("mdx-content.mdx", IMPORT_PAGE("import { MdxContent } from '@vllnt/ui'"), EXPORTED), [
    "mdx-content.mdx: imports MdxContent, which @vllnt/ui does not export. Write MDXContent in the ## Import block.",
  ]);
  assert.match(docsImportProblems("x.mdx", IMPORT_PAGE("import { Nothing } from '@vllnt/ui'"), EXPORTED)[0], /Remove it from the ## Import block/);
  const renamed = docsImportProblems("progress-card.mdx", IMPORT_PAGE("import { ContentCard } from '@vllnt/ui'"), EXPORTED, new Map([["ContentCard", "ProgressCard"]]));
  assert.match(renamed[0], /exports this module's ContentCard as ProgressCard/);
});

test("importBlockNames writes the names the root exports, once, and drops the rest", () => {
  const rootNames = new Map([["ContentCard", "ProgressCard"], ["Helper", "Helper"]]);
  assert.deepEqual(importBlockNames(["ContentCard", "Private", "Helper", "ContentCard"], rootNames), ["ProgressCard", "Helper"]);
  assert.deepEqual(importBlockNames(["A", "A"], new Map()), ["A"]);
});

const COMPONENTS = new URL("../packages/ui/src/components/", import.meta.url);
/**
 * What `src/components/index.ts` exports for the components in `docs-barrel.json`, as the
 * generator's barrel reader gives it. Written out because that reader loads `typescript`, which
 * this job does not install; `packages/ui/src/subpaths.test.ts` checks the file against the reader.
 */
const BARREL = JSON.parse(readFileSync(new URL("../packages/ui/scripts/lib/docs-barrel.json", import.meta.url), "utf8"));
const IMPORTABLE = new Map(
  Object.entries(BARREL).map(([dir, { runtime, types }]) => [
    dir,
    { importable: new Set([...types, ...Object.values(runtime)]), rootNames: new Map(Object.entries(runtime)) },
  ]),
);
const generatedPage = (dir) => {
  const component = analyzeComponent(new URL(dir, COMPONENTS).pathname, [], IMPORTABLE);
  assert.ok(component, `no component in ${dir}`);
  return generateMdx(component);
};

test("generator writes the exported name in a page's Import block, which the docs import check accepts", () => {
  const page = generatedPage("molecules/progress-card");
  assert.match(page, /^import \{ ProgressCard \} from '@vllnt\/ui'$/m);
  assert.doesNotMatch(page, /import \{[^}]*ContentCard/);
  assert.deepEqual(docsImportProblems("progress-card.mdx", page, new Set(["ProgressCard"]), new Map([["ContentCard", "ProgressCard"]])), []);
});

test("generator leaves the props tables of private parts out", () => {
  const checklist = generatedPage("atoms/checklist");
  assert.match(checklist, /`items`/);
  assert.doesNotMatch(checklist, /### Checklist(?:ItemRow|Header)\b/);
  const quiz = generatedPage("atoms/quiz");
  assert.match(quiz, /`options`/);
  assert.doesNotMatch(quiz, /### Quiz(?:ResultIcon|OptionButton|Hint|Result|Header|Actions)\b/);
});

test("generator names an exported props type once above the props table and does not repeat it as a type", () => {
  const blogCard = generatedPage("molecules/blog-card");
  assert.equal(blogCard.match(/^Props: `ContentCardProps`$/gm)?.length, 1);
  assert.ok(blogCard.indexOf("Props: `ContentCardProps`") < blogCard.indexOf("| Prop | Type |"));
  assert.doesNotMatch(blogCard, /^### ContentCardProps$/m);
  assert.match(blogCard, /^### ContentCardPost$/m);
  // SeparatorProps is not exported, so the page does not name it.
  assert.doesNotMatch(generatedPage("atoms/separator"), /^Props: /m);
});

test("generator reads the props table from the type the component's function takes, not the file's first props type", () => {
  // EraComparison takes `EraComparisonProps & …`, an alias of the native <section> props with no
  // fields of its own; the file's first object `…Props` type is EraColumnProps, a part's props.
  const page = generatedPage("atoms/era-comparison");
  const api = page.slice(page.indexOf("{/* api-table:start */}"), page.indexOf("{/* api-table:end */}"));
  assert.match(api, /^Props: `EraComparisonProps`$/m);
  assert.match(api, /^Also accepts all native `<section>` element props\.$/m);
  assert.doesNotMatch(api, /\| `color` \|/);
  assert.match(page, /^### EraColumnProps$/m);
  // BlogCard takes `props: ContentCardProps`, the type its table is read from.
  assert.match(generatedPage("molecules/blog-card"), /^Props: `ContentCardProps`$/m);
});

/** Resolves `ScrimLevel` in a file whose cva call has `prefix` before it. */
const scrimLevel = (prefix) => {
  const source = [
    `const scrimVariants = ${prefix}cva("absolute", {`,
    "  variants: {",
    '    level: { dim: "bg-black/50", strong: "bg-black/80" },',
    "  },",
    "});",
    "export type ScrimLevel = NonNullable<",
    '  VariantProps<typeof scrimVariants>["level"]',
    ">;",
  ].join("\n");
  return createTypeResolver("/c/scrim.tsx", (path) => (path === "/c/scrim.tsx" ? source : undefined))("ScrimLevel").text;
};

test("type resolver lists the values of a cva variant behind a /* @__PURE__ */ marker", () => {
  assert.equal(scrimLevel("/* @__PURE__ */ "), '"dim" | "strong"');
  assert.equal(scrimLevel("/* a */\n  /** b */ "), '"dim" | "strong"');
  assert.match(generatedPage("atoms/scrim"), /^\| `level` \| `"dim" \\\| "strong"` \|/m);
  assert.match(generatedPage("atoms/chain-of-thought"), /`"active" \\\| "complete" \\\| "error" \\\| "pending"`/);
});

test("type resolver keeps the name when a comment before the cva call never closes, in linear time", () => {
  assert.equal(scrimLevel("/* @__PURE__ "), "ScrimLevel");
  const started = performance.now();
  assert.equal(scrimLevel(`/*${"*//*".repeat(3000)} `), "ScrimLevel");
  assert.ok(performance.now() - started < 1000, "skipping the comments backtracks");
});

test("generator defines every array its usage example passes, including arrays of plain values", () => {
  const usage = (page) => page.slice(page.indexOf("## Usage"), page.indexOf("## API Reference"));
  const progressCard = usage(generatedPage("molecules/progress-card"));
  assert.match(progressCard, /^const metadata = \["value"\]$/m);
  for (const dir of ["molecules/progress-card", "molecules/blog-card", "atoms/checklist", "atoms/quiz"]) {
    const example = usage(generatedPage(dir));
    for (const [, prop, value] of example.matchAll(/^ {2}(\w+)=\{(\w+)\}$/gm)) {
      assert.match(example, new RegExp(`^const ${value} = `, "m"), `${dir}: ${prop}={${value}} without a const`);
    }
  }
});

test("parameterType reads only the component's own parameter list", () => {
  assert.equal(parameterType("function BlogCard(props: ContentCardProps) {}", "BlogCard"), "ContentCardProps");
  assert.equal(
    parameterType('export const Era = /* @__PURE__ */ named("Era", ({ a = f(1) }: EraProps & { ref?: R }) => (\n  <section />\n));', "Era"),
    "EraProps",
  );
  assert.equal(parameterType("const Dot = forwardRef<HTMLSpanElement, DotProps>(function Dot({ a }: DotProps, ref) {});", "Dot"), "DotProps");
  // An apostrophe in a comment does not start a string.
  assert.equal(parameterType("const X = ({ a, /* don't */ b }: XProps) => null;", "X"), "XProps");
  assert.equal(parameterType("const Y = ({ a, // don't\n  b }: YProps) => null;", "Y"), "YProps");
  // No annotation on the component's own parameters: the later function's type is not the component's.
  const later = "\nfunction Other(props: OtherProps) {}\nconst Third = ({ b }: ThirdProps) => null;";
  assert.equal(parameterType(`export function Empty(): ReactNode {\n  return null;\n}${later}`, "Empty"), undefined);
  assert.equal(
    parameterType(`export const Ref = forwardRef<HTMLDivElement, { a: string }>((props, ref) => <div ref={ref} />);${later}`, "Ref"),
    undefined,
  );
  assert.equal(parameterType(`const Bare = named("Bare", Impl);${later}`, "Bare"), undefined);
});

test("extractTypeBlock does not count braces inside comments and strings", () => {
  const list = "({ a /* }: Wrong */ }: XProps)";
  assert.equal(extractTypeBlock(list, 0), " a /* }: Wrong */ ");
  assert.equal(parameterType(`const X = ${list} => null;`, "X"), "XProps");
  assert.equal(parameterType("const Y = ({ a, // }: Wrong\n  b }: YProps) => null;", "Y"), "YProps");
  assert.equal(parameterType('const Z = ({ a = "}: Wrong" }: ZProps) => null;', "Z"), "ZProps");
  assert.equal(extractTypeBlock("{ a: string; /* never closes }", 0), "");
});

test("parsePropsFromBlock keeps only the members of TutorialCompleteProps", () => {
  const source = readFileSync(
    new URL(
      "../packages/ui/src/components/organisms/tutorial-complete/tutorial-complete.tsx",
      import.meta.url,
    ),
    "utf8",
  );
  const block = extractTypeBlock(
    source,
    source.indexOf("export type TutorialCompleteProps ="),
  );
  const props = parsePropsFromBlock(block);

  assert.deepEqual(
    props.map(({ name }) => name),
    [
      "backHref",
      "completedSections",
      "completionPercent",
      "labels",
      "linkComponent",
      "onGoToSection",
      "onRestart",
      "profile",
      "relatedContent",
      "sectionLabelAs",
      "sections",
      "shareUrl",
      "title",
      "titleAs",
    ],
  );
  assert.equal(props.find(({ name }) => name === "profile").required, false);
});

for (const [kind, type] of [
  ["object", "{\n  nested: string;\n}"],
  ["generic", "Wrapper<{\n  nested: string;\n}>"],
  ["callback", "(\n  nested: string,\n) => void"],
  ["tuple", "[\n  nested: string,\n]"],
]) {
  test(`parsePropsFromBlock excludes nested ${kind} members`, () => {
    assert.deepEqual(
      parsePropsFromBlock(
        `before: string;\nvalue?: ${type};\nafter: number;`,
      ).map(({ name, required }) => ({ name, required })),
      [
        { name: "before", required: true },
        { name: "value", required: false },
        { name: "after", required: true },
      ],
    );
  });
}

test("parsePropsFromBlock ignores delimiters and fake props in comments and strings", () => {
  assert.deepEqual(
    parsePropsFromBlock(`
      /** { < ( [\n      bogus: number;\n      */
      // bogus: string;
      label?: "{<([" | "})>]";
      onChange: (value: string) => void;
      profile?: {
        // bogus: number;
        socialLinks: { href: string; label: string }[];
      };
      title: string;
    `),
    [
      { name: "label", required: false, type: '"{<([" | "})>]"' },
      { name: "onChange", required: true, type: "(value: string) => void" },
      {
        name: "profile",
        required: false,
        type: "{",
      },
      { name: "title", required: true, type: "string" },
    ],
  );
});

test("parsePropsFromBlock skips escaped quotes before counting delimiters", () => {
  const props = parsePropsFromBlock(String.raw`
    label?: "escaped \"{<([";
    title: string;
  `);
  assert.deepEqual(props, [
    { name: "label", required: false, type: String.raw`"escaped \"{<(["` },
    { name: "title", required: true, type: "string" },
  ]);
});

test("escaped quotes stay inside a string type for the scanner and props parser", () => {
  const source = String.raw`label: "a \"b\" {c}";`;
  assert.equal(
    skipCommentOrString(source, source.indexOf('"')),
    source.lastIndexOf('"'),
  );
  assert.deepEqual(parsePropsFromBlock(source), [
    { name: "label", required: true, type: String.raw`"a \"b\" {c}"` },
  ]);
});

test("extractTypeBlock ignores braces between escaped quotes", () => {
  const block = String.raw`label: "a \"} b\" {c}"; title: string;`;
  assert.equal(extractTypeBlock(`type Props = {${block}};`, 0), block);
});

test("parameterType ignores parentheses between escaped quotes", () => {
  const source = String.raw`function Example({ label = "a \")\" (c)" }: ExampleProps) {}`;
  assert.equal(parameterType(source, "Example"), "ExampleProps");
});

test("parsePropsFromBlock keeps required props after nested template literals", () => {
  const block = "marker?: `prefix${`[`}`;\nitems: string[];";
  assert.deepEqual(parsePropsFromBlock(block), [
    { name: "marker", required: false, type: "`prefix${`[`}`" },
    { name: "items", required: true, type: "string[]" },
  ]);
});

test("template interpolations ignore braces in strings and track nested object braces", () => {
  const block =
    'marker?: `prefix${{ label: "}", value: `[` }.label}`;\nitems: string[];';
  assert.deepEqual(parsePropsFromBlock(block), [
    {
      name: "marker",
      required: false,
      type: '`prefix${{ label: "}", value: `[` }.label}`',
    },
    { name: "items", required: true, type: "string[]" },
  ]);
});
