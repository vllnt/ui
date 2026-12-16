import assert from "node:assert/strict";
import { test } from "node:test";

import { createTypeResolver, splitReferences, splitUnion } from "../packages/ui/scripts/lib/type-resolver.ts";

const DIRECTORY = "/repo/components/atoms/badge";
const MAIN = `${DIRECTORY}/badge.tsx`;

/** A resolver over in-memory files; `files` maps a path to its text. */
function resolverFor(files, siblings = []) {
  return createTypeResolver(MAIN, (path) => files[path], siblings);
}

const BADGE = `
import { cva, type VariantProps } from "../../../lib/variants";

const badgeVariants = cva("base", {
  // a variant value that is not a plain string must still count
  variants: {
    tone: {
      neutral: "a",
      "danger-solid": cn("b", "c"),
      success: ["d", "e"],
    },
    dot: { true: "x", false: "y" },
  },
  defaultVariants: { tone: "neutral" },
});

type BadgeStyle = VariantProps<typeof badgeVariants>;
`;

test("an indexed access into cva variants lists every variant value, whatever its value looks like", () => {
  const resolve = resolverFor({ [MAIN]: BADGE });
  assert.equal(resolve('BadgeStyle["tone"]').text, '"neutral" | "danger-solid" | "success"');
  assert.equal(resolve('BadgeStyle["dot"]').text, "true | false");
  assert.equal(resolve('VariantProps<typeof badgeVariants>["tone"]').text, '"neutral" | "danger-solid" | "success"');
});

test("an alias of NonNullable cva variants resolves, and an unknown variant stays as written", () => {
  const source = `${BADGE}\nexport type Tone = NonNullable<VariantProps<typeof badgeVariants>["tone"]>;`;
  const resolve = resolverFor({ [MAIN]: source });
  assert.equal(resolve("Tone").text, '"neutral" | "danger-solid" | "success"');
  assert.equal(resolve('BadgeStyle["size"]').text, 'BadgeStyle["size"]');
  assert.deepEqual(resolve('BadgeStyle["size"]').declared, { BadgeStyle: MAIN });
});

test("an alias of literals is inlined, with parentheses where a union needs them", () => {
  const source = `type Status = "idle" | "busy";\ntype Level = 1 | 2;`;
  const resolve = resolverFor({ [MAIN]: source });
  assert.equal(resolve("Status").text, '"idle" | "busy"');
  assert.equal(resolve("Status | null").text, '"idle" | "busy" | null');
  assert.equal(resolve("Status[]").text, '("idle" | "busy")[]');
  assert.equal(resolve("Level").text, "1 | 2");
  assert.equal(resolve("Record<Status, string>").text, 'Record<"idle" | "busy", string>');
  assert.deepEqual(resolve("Status[]").declared, {});
});

test("an alias is found in a relative import and in a sibling file", () => {
  const files = {
    [MAIN]: `import type { HeadingTag } from "../../../lib/types";\nimport { type Size as BadgeSize } from "./types";`,
    "/repo/lib/types.ts": `export type HeadingTag = "h1" | "h2";`,
    [`${DIRECTORY}/types.ts`]: `export type Size = "sm" | "lg";\nexport type Side = "left" | "right";`,
  };
  const resolve = resolverFor(files, [`${DIRECTORY}/types.ts`]);
  assert.equal(resolve("HeadingTag").text, '"h1" | "h2"');
  assert.equal(resolve("BadgeSize").text, '"sm" | "lg"');
  assert.equal(resolve("Side").text, '"left" | "right"');
});

test("keyof typeof lists the keys of a const object and (typeof LIST)[number] the items of a const array", () => {
  const source = [
    "const sizeClasses = { sm: 'a', md: 'b', 'x-lg': 'c' } as const;",
    'const OPTIONS = ["light", "dark", "system"] as const;',
    "type ThemeOption = (typeof OPTIONS)[number];",
  ].join("\n");
  const resolve = resolverFor({ [MAIN]: source });
  assert.equal(resolve("keyof typeof sizeClasses").text, '"sm" | "md" | "x-lg"');
  assert.equal(resolve("ThemeOption").text, '"light" | "dark" | "system"');
});

test("an indexed access into an object type takes the member, and a named member stays named and declared", () => {
  const source = [
    "type Props = {",
    "  labels: { close: string; open?: string };",
    "  item: Item;",
    '  mode?: "a" | "b";',
    "};",
    "type Item = { id: string };",
  ].join("\n");
  const resolve = resolverFor({ [MAIN]: source });
  assert.equal(resolve('Props["labels"]').text, "{ close: string; open?: string }");
  assert.equal(resolve('Props["mode"]').text, '"a" | "b"');
  assert.equal(resolve('Props["mode"][]').text, '("a" | "b")[]');
  assert.deepEqual(resolve('Props["item"]'), { declared: { Item: MAIN }, text: "Item" });
  assert.equal(resolve('Omit<Props["labels"], "close">').text, 'Omit<{ close: string; open?: string }, "close">');
});

test("a type that cannot be resolved stays named, and only types this repo declares are reported", () => {
  const source = [
    "type Item = { id: string };",
    `type Wide = ${Array.from({ length: 20 }, (_, index) => `"member-${index}"`).join(" | ")};`,
    "type Handler = (value: string) => void;",
  ].join("\n");
  const resolve = resolverFor({ [MAIN]: source });
  assert.deepEqual(resolve("Item[]"), { declared: { Item: MAIN }, text: "Item[]" });
  assert.deepEqual(resolve("Wide"), { declared: { Wide: MAIN }, text: "Wide" });
  assert.deepEqual(resolve("Handler | null"), { declared: { Handler: MAIN }, text: "Handler | null" });
  assert.deepEqual(resolve("React.ReactNode | CustomEvent | TData"), { declared: {}, text: "React.ReactNode | CustomEvent | TData" });
});

test("aliases that point at each other do not loop, and a name inside a string literal is left alone", () => {
  const source = 'type A = B;\ntype B = A;\ntype Kind = "Item" | "Other";';
  const resolve = resolverFor({ [MAIN]: source });
  assert.equal(resolve("A").text, "A");
  assert.equal(resolve("Kind").text, '"Item" | "Other"');
});

test("splitReferences cuts the type at the declared names only", () => {
  const parts = splitReferences('Item[] | "Item" | Other', ["Item"]);
  assert.deepEqual(parts, [
    { reference: "Item", text: "Item" },
    { text: '[] | "Item" | Other' },
  ]);
});

test("splitUnion splits at the top level only", () => {
  assert.deepEqual(splitUnion('| "a" | "b"'), ['"a"', '"b"']);
  assert.deepEqual(splitUnion('Record<"a" | "b", X>'), ['Record<"a" | "b", X>']);
  assert.deepEqual(splitUnion("(a: A | B) => void | null"), ["(a: A | B) => void", "null"]);
  assert.deepEqual(splitUnion('"a|b"'), ['"a|b"']);
});
