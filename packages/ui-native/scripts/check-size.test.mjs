import assert from "node:assert/strict";
import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, test } from "node:test";

import { checkSize } from "./check-size.mjs";

let root;
let coreDirectory;
let nativeDirectory;

function write(path, contents) {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, contents);
}

function publishedPackage(directory, exports) {
  write(
    join(directory, "package.json"),
    JSON.stringify({ publishConfig: { exports } }),
  );
}

// A two-package fixture shaped like the real ones: ui-native's dist is one
// file per module, and only the theme module imports ui-core values.
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "ui-native-size-test-"));
  coreDirectory = join(root, "ui-core");
  nativeDirectory = join(root, "ui-native");
  publishedPackage(coreDirectory, {
    ".": { "react-native": "./dist/index.js" },
    "./tokens.json": "./tokens.json",
  });
  write(
    join(coreDirectory, "dist/index.js"),
    `export const lightTheme = { color: "#000" };\n`,
  );
  publishedPackage(nativeDirectory, {
    ".": { "react-native": "./dist/index.js", types: "./dist/index.d.ts" },
    "./registry.json": "./registry.json",
  });
  write(
    join(nativeDirectory, "dist/index.js"),
    `export { ThemeProvider } from "./theme.js";\nexport { Button } from "./button.js";\n`,
  );
  write(
    join(nativeDirectory, "dist/theme.js"),
    `import { lightTheme } from "@vllnt/ui-core";\nexport function ThemeProvider(props) { return [lightTheme, props.children]; }\n`,
  );
  write(
    join(nativeDirectory, "dist/button.js"),
    `import { View } from "react-native";\nexport function Button(props) { return [View, props.label]; }\n`,
  );
});

afterEach(() => {
  rmSync(root, { force: true, recursive: true });
});

/** Budgets equal to what the fixture measures now, so any growth fails. */
async function exactBudget() {
  const loose = {
    esbuild: [
      { exports: ["ThemeProvider", "Button"], maxBytes: 1e9, maxGzipBytes: 1e9, name: "pair" },
      { exports: "*", maxBytes: 1e9, maxGzipBytes: 1e9, name: "all" },
    ],
    importWalk: { entries: [{ entry: ".", maxBytes: 1e9 }], uiCoreMaxBytes: 1e9 },
  };
  const { esbuildRows, failures, walkRows } = await checkSize({
    budget: loose,
    coreDirectory,
    nativeDirectory,
  });
  assert.deepEqual(failures, []);
  return {
    esbuild: esbuildRows.map(({ bytes, exports, gzipBytes, name }) => ({
      exports,
      maxBytes: bytes,
      maxGzipBytes: gzipBytes,
      name,
    })),
    importWalk: {
      entries: walkRows.map(({ bytes, entry }) => ({ entry, maxBytes: bytes })),
      uiCoreMaxBytes: walkRows[0].coreBytes,
    },
  };
}

async function failuresFor(budget) {
  return (await checkSize({ budget, coreDirectory, nativeDirectory })).failures;
}

test("passes when every measure is within its budget", async () => {
  const budget = await exactBudget();
  const { walkRows } = await checkSize({ budget, coreDirectory, nativeDirectory });
  assert.deepEqual(await failuresFor(budget), []);
  // index, theme, button and ui-core; react-native stays the app's.
  assert.equal(walkRows[0].files, 4);
});

test("fails when a component grows the minified bundle", async () => {
  const budget = await exactBudget();
  appendFileSync(
    join(nativeDirectory, "dist/button.js"),
    `export const label = "${"grown ".repeat(40)}";\n`,
  );
  const failures = await failuresFor(budget);
  assert.ok(failures.some((failure) => /^pair: .* exceeds the/.test(failure)), failures.join("\n"));
  assert.ok(failures.some((failure) => /Shrink the module that grew/.test(failure)));
});

test("catches ui-core growth that esbuild tree-shakes away but Metro keeps", async () => {
  const budget = await exactBudget();
  appendFileSync(
    join(coreDirectory, "dist/index.js"),
    `export const unusedTable = "${"x".repeat(500)}";\n`,
  );
  const failures = await failuresFor(budget);
  assert.ok(!failures.some((failure) => failure.startsWith("pair:")), failures.join("\n"));
  assert.ok(failures.some((failure) => /^"\." reaches .* over its \d+ B budget/.test(failure)));
  assert.ok(
    failures.some((failure) => /reaches \d+ B of @vllnt\/ui-core \(dist\/index\.js\), over the \d+ B cap/.test(failure)),
    failures.join("\n"),
  );
});

test("fails on a shared chunk and names tsup splitting", async () => {
  const budget = await exactBudget();
  write(join(nativeDirectory, "dist/chunk-ABC123.js"), "export {};\n");
  const failures = await failuresFor(budget);
  assert.ok(failures.some((failure) => /chunk-ABC123\.js .*splitting: false/.test(failure)), failures.join("\n"));
});

test("asks for a budget when a new published entry appears", async () => {
  const budget = await exactBudget();
  publishedPackage(nativeDirectory, {
    ".": { "react-native": "./dist/index.js" },
    "./button": { "react-native": "./dist/button.js" },
  });
  const failures = await failuresFor(budget);
  assert.deepEqual(failures, [
    `publishConfig.exports["./button"] has no import-walk budget: add { "entry": "./button", "maxBytes": <measured + 3%> } to importWalk.entries in scripts/size-budget.json.`,
  ]);
});

/** Adds `./*` → `dist/subpaths/*.js` with `theme` and `button` subpaths. */
function addSubpaths() {
  publishedPackage(nativeDirectory, {
    ".": { "react-native": "./dist/index.js" },
    "./*": { "react-native": "./dist/subpaths/*.js", types: "./dist/subpaths/*.d.ts" },
  });
  write(
    join(nativeDirectory, "dist/subpaths/theme.js"),
    `export { ThemeProvider } from "../theme.js";\n`,
  );
  write(
    join(nativeDirectory, "dist/subpaths/button.js"),
    `export { Button } from "../button.js";\n`,
  );
  write(join(nativeDirectory, "dist/subpaths/button.d.ts"), "export {};\n");
}

const walkBudget = (entries, uiCoreMaxBytes = 1e9) => ({
  esbuild: [],
  importWalk: { entries, uiCoreMaxBytes },
});

test("walks every file a pattern export matches, under the pattern budget", async () => {
  addSubpaths();
  const { failures, walkRows } = await checkSize({
    budget: walkBudget([
      { entry: ".", maxBytes: 1e9 },
      { entry: "./*", maxBytes: 1e9 },
    ]),
    coreDirectory,
    nativeDirectory,
  });
  assert.deepEqual(failures, []);
  assert.deepEqual(
    walkRows.map(({ entry, files, pattern }) => [entry, files, pattern]).sort(),
    [
      [".", 4, undefined],
      ["./button", 2, "./*"],
      ["./theme", 3, "./*"],
    ],
  );
});

test("an exact budget wins over its pattern's", async () => {
  addSubpaths();
  const failures = await failuresFor(
    walkBudget([
      { entry: ".", maxBytes: 1e9 },
      { entry: "./button", maxBytes: 1 },
      { entry: "./*", maxBytes: 1e9 },
    ]),
  );
  assert.equal(failures.length, 1, failures.join("\n"));
  assert.match(failures[0], /^"\.\/button" reaches 2 files/);
});

test("fails when a subpath reaches the ui-core root barrel", async () => {
  addSubpaths();
  const { walkRows } = await checkSize({
    budget: walkBudget([
      { entry: ".", maxBytes: 1e9 },
      { entry: "./*", maxBytes: 1e9 },
    ]),
    coreDirectory,
    nativeDirectory,
  });
  const cap = Math.max(...walkRows.map(({ coreBytes }) => coreBytes));
  appendFileSync(
    join(nativeDirectory, "dist/subpaths/button.js"),
    `export { lightTheme } from "@vllnt/ui-core";\n`,
  );
  appendFileSync(
    join(coreDirectory, "dist/index.js"),
    `export const designTokens = "${"x".repeat(500)}";\n`,
  );
  const failures = await failuresFor(
    walkBudget(
      [
        { entry: ".", maxBytes: 1e9 },
        { entry: "./*", maxBytes: 1e9 },
      ],
      cap,
    ),
  );
  assert.ok(
    failures.some((failure) => /^"\.\/button" reaches \d+ B of @vllnt\/ui-core \(dist\/index\.js\)/.test(failure)),
    failures.join("\n"),
  );
});

/** Adds a ui-core `./scene` entry that imports a sibling chunk, as tsup emits. */
function addCoreScene() {
  publishedPackage(coreDirectory, {
    ".": { "react-native": "./dist/index.js" },
    "./scene": { "react-native": "./dist/scene.js" },
  });
  write(
    join(coreDirectory, "dist/scene.js"),
    `import { names } from "./chunk-ABC123.js";\nexport const check = (value) => names.includes(value);\n`,
  );
  write(
    join(coreDirectory, "dist/chunk-ABC123.js"),
    `export const names = ["activate", "dismiss"];\n`,
  );
}

const coreBudget = (coreEntries) => ({
  esbuild: [],
  importWalk: {
    coreEntries,
    entries: [{ entry: ".", maxBytes: 1e9 }],
    uiCoreMaxBytes: 1e9,
  },
});

test("walks each ui-core entry the budget lists, chunks included", async () => {
  addCoreScene();
  const { coreRows, failures } = await checkSize({
    budget: coreBudget([{ entry: "./scene", maxBytes: 1e9 }]),
    coreDirectory,
    nativeDirectory,
  });
  assert.deepEqual(failures, []);
  assert.deepEqual(
    coreRows.map(({ entry, files }) => [entry, files]),
    [["./scene", 2]],
  );
});

test("fails when a ui-core entry grows past its own budget", async () => {
  addCoreScene();
  const { coreRows } = await checkSize({
    budget: coreBudget([{ entry: "./scene", maxBytes: 1e9 }]),
    coreDirectory,
    nativeDirectory,
  });
  appendFileSync(
    join(coreDirectory, "dist/chunk-ABC123.js"),
    `export const unusedTable = "${"x".repeat(500)}";\n`,
  );
  const failures = await failuresFor(
    coreBudget([{ entry: "./scene", maxBytes: coreRows[0].bytes }]),
  );
  assert.equal(failures.length, 1, failures.join("\n"));
  assert.match(
    failures[0],
    /^@vllnt\/ui-core "\.\/scene" reaches 2 files, \d+ B through static imports, over its \d+ B budget/,
  );
});

test("names a ui-core budget entry the package does not export", async () => {
  const failures = await failuresFor(
    coreBudget([{ entry: "./scene", maxBytes: 1e9 }]),
  );
  assert.deepEqual(failures, [
    `importWalk.coreEntries "./scene" is not in the @vllnt/ui-core publishConfig.exports: remove it from scripts/size-budget.json.`,
  ]);
});

test("asks once for a pattern budget", async () => {
  addSubpaths();
  const failures = await failuresFor(walkBudget([{ entry: ".", maxBytes: 1e9 }]));
  assert.deepEqual(failures, [
    `publishConfig.exports["./*"] has no import-walk budget: add { "entry": "./*", "maxBytes": <measured + 3%> } to importWalk.entries in scripts/size-budget.json.`,
  ]);
});
