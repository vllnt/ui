import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

import ts from "typescript";
import { describe, expect, it } from "vitest";

const NOT_RUNTIME =
  /\.(?:stories|test|test-d|visual|visual\.fixture)\.[jt]sx?$|\.d\.ts$/;

const SKIPPED_DIRECTORIES = new Set(["__tests__"]);

/**
 * The array and string methods that came after ES2020, with ES2022's `at`
 * and ES2023's `findLast`, `findLastIndex`, `toReversed`, `toSorted`,
 * `toSpliced` and `with`. tsup builds for `es2020` and leaves them as
 * written, so they throw in browsers from before 2022 (Safari before 15.4,
 * Chrome before 92 or 110).
 */
const NEWER_METHODS = new Set([
  "at",
  "findLast",
  "findLastIndex",
  "toReversed",
  "toSorted",
  "toSpliced",
  "with",
]);

/**
 * Runtime files that called one of those before this guard. Fix one, then
 * take it off the list. A file not on the list may call none.
 */
const BEFORE_THE_GUARD = new Set([
  "components/atoms/kbd/kbd.tsx",
  "components/atoms/segmented-control/segmented-control.tsx",
  "components/atoms/tags-input/tags-input.tsx",
  "components/molecules/conversation-thread/conversation-thread.tsx",
  "components/molecules/metric-gauge/metric-gauge.tsx",
  "components/molecules/scope-selector/scope-selector.tsx",
  "components/molecules/sidebar/sidebar.tsx",
  "components/organisms/candlestick-chart/candlestick-chart.tsx",
  "components/organisms/chart/area-chart.tsx",
  "components/organisms/chart/line-chart.tsx",
  "components/organisms/tree-view/tree-view.tsx",
  "lib/qr-encoder.ts",
  "lib/ui-sdk-dismiss.tsx",
  "lib/use-focus-containment.ts",
]);

/** The name of a call newer than ES2020: a method of `NEWER_METHODS`, `Object.hasOwn` or `structuredClone`. */
function newerCall(node: ts.CallExpression): string | undefined {
  const callee = node.expression;
  if (ts.isIdentifier(callee)) {
    return callee.text === "structuredClone" ? callee.text : undefined;
  }
  if (!ts.isPropertyAccessExpression(callee)) {
    return undefined;
  }
  const isHasOwn =
    ts.isIdentifier(callee.expression) &&
    callee.expression.text === "Object" &&
    callee.name.text === "hasOwn";
  return isHasOwn || NEWER_METHODS.has(callee.name.text)
    ? callee.name.text
    : undefined;
}

/** The names of the calls newer than ES2020 in a source text, read as code: strings and comments hold none. */
function newerCalls(name: string, code: string): string[] {
  const calls: string[] = [];
  const visit = (node: ts.Node) => {
    const found = ts.isCallExpression(node) ? newerCall(node) : undefined;
    if (found !== undefined) {
      calls.push(found);
    }
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(name, code, ts.ScriptTarget.Latest));
  return calls;
}

function runtimeFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      return SKIPPED_DIRECTORIES.has(entry.name) ? [] : runtimeFiles(path);
    }
    return /\.[jt]sx?$/.test(entry.name) && !NOT_RUNTIME.test(entry.name)
      ? [path]
      : [];
  });
}

describe("runtime source", () => {
  it.each([
    { code: "items.toReversed()", found: ["toReversed"] },
    { code: "items.toSorted(compare)", found: ["toSorted"] },
    { code: "items.toSpliced(1, 1)", found: ["toSpliced"] },
    { code: "items.with(0, value)", found: ["with"] },
    { code: "items\n  .toReversed ()", found: ["toReversed"] },
    { code: "items.at(-1)", found: ["at"] },
    { code: "items?.at(0)", found: ["at"] },
    { code: "text.at(-1)", found: ["at"] },
    { code: "items.findLast(isDone)", found: ["findLast"] },
    { code: "items.findLastIndex(isDone)", found: ["findLastIndex"] },
    { code: "Object.hasOwn(map, key)", found: ["hasOwn"] },
    { code: "structuredClone(value)", found: ["structuredClone"] },
    {
      code: "const last = [...items].sort().at(-1);",
      found: ["at"],
    },
  ])("sees $found in $code", ({ code, found }) => {
    expect(newerCalls("sample.ts", code)).toEqual(found);
  });

  it.each([
    "items.attach(file)",
    "items.find(isDone)",
    "Object.hasOwnProperty.call(map, key)",
    "item.at = 1",
    "structuredCloneable(value)",
    "// items.at(-1)",
    'const text = "items.at(-1)";',
    "const text = `Object.hasOwn(map, key)`;",
    "/** Use `items.toSorted()` */ const sorted = [...items].sort();",
  ])("leaves %j alone", (code) => {
    expect(newerCalls("sample.ts", code)).toEqual([]);
  });

  it("uses no method newer than the es2020 build target, but in the files listed before the guard", () => {
    const source = import.meta.dirname;
    const offenders = runtimeFiles(source)
      .filter(
        (file) =>
          newerCalls(file, readFileSync(file, "utf8")).length > 0 &&
          !BEFORE_THE_GUARD.has(relative(source, file)),
      )
      .map((file) => relative(source, file));
    expect(offenders).toEqual([]);
  });
});
