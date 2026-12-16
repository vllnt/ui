import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const COMPONENTS = fileURLToPath(new URL("../packages/ui/src/components", import.meta.url));

const cellsOf = (line) => line.replace(/\\\|/g, "").split("|").slice(1, -1);

/**
 * What would break a markdown table in a component doc, as the MDX compiler reads it: a row
 * with another number of cells than its header (a bare `|` splits a cell, even inside a code
 * span), and a `<` or `{` outside a code span, which MDX reads as JSX or an expression.
 */
function tableProblems(source) {
  const problems = [];
  let fenced = false;
  let block = [];
  const flush = () => {
    const [header] = block;
    for (const { number, text } of block) {
      const cells = cellsOf(text);
      if (cells.length !== cellsOf(header.text).length) {
        problems.push(`line ${number}: ${cells.length} cells, the header has ${cellsOf(header.text).length}`);
      }
      for (const cell of cells) {
        if (/[<{]/.test(cell.replace(/`[^`]*`/g, ""))) {
          problems.push(`line ${number}: \`<\` or \`{\` outside a code span`);
          break;
        }
      }
    }
    block = [];
  };
  source.split("\n").forEach((text, index) => {
    if (/^\s*```/.test(text)) {
      fenced = !fenced;
      flush();
    } else if (!fenced && text.startsWith("|")) {
      block.push({ number: index + 1, text });
    } else {
      flush();
    }
  });
  flush();
  return problems;
}

function mdxFiles(directory) {
  return readdirSync(directory, { recursive: true })
    .filter((entry) => entry.endsWith(".mdx"))
    .map((entry) => join(directory, entry));
}

test("tableProblems finds a bare pipe in a code span, the row that broke the Storybook build", () => {
  const header = "| Prop | Type | Required | Description |";
  const bad = [
    header,
    "| `onSubmit` | `(email: string) => Promise<void> \\| void` | Yes | Callback: `(email: string) => Promise<void> | void` |",
  ].join("\n");
  assert.deepEqual(tableProblems(bad), [
    "line 2: 5 cells, the header has 4",
    "line 2: `<` or `{` outside a code span",
  ]);
  assert.deepEqual(tableProblems(bad.replace("Promise<void> | void` |", "Promise<void> \\| void` |")), []);
});

test("tableProblems leaves tables inside code fences alone", () => {
  assert.deepEqual(tableProblems("```md\n| a | b |\n| c |\n```\n"), []);
});

test("generated props tables show no indexed access and no VariantProps", () => {
  const unresolved = mdxFiles(COMPONENTS).flatMap((file) => {
    const generated = readFileSync(file, "utf8").split("{/* api-table:start */}")[1]?.split("{/* api-table:end */}")[0] ?? "";
    return generated
      .split("\n")
      .filter((line) => line.startsWith("|") && /\w\[\s*["']|VariantProps<|keyof typeof/.test(line.replace(/\]\([^)]*\)/g, "")))
      .map((line) => `${file.slice(COMPONENTS.length + 1)}: ${line.slice(0, 80)}`);
  });
  assert.deepEqual(unresolved, []);
});

test("every table in a component doc compiles as MDX", () => {
  const problems = mdxFiles(COMPONENTS).flatMap((file) =>
    tableProblems(readFileSync(file, "utf8")).map((problem) => `${file.slice(COMPONENTS.length + 1)}: ${problem}`),
  );
  assert.deepEqual(problems, []);
});
