import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  extractTypeBlock,
  parsePropsFromBlock,
  skipCommentOrString,
} from "../packages/ui/scripts/lib/component-source.ts";
import { parameterType } from "../packages/ui/scripts/generate-docs.ts";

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
