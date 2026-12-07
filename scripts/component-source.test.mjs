import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  extractTypeBlock,
  parsePropsFromBlock,
} from "../packages/ui/scripts/lib/component-source.ts";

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
