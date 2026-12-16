import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { test } from "node:test";

import ts from "typescript";

import {
  collectSubpaths,
  moduleExports,
  packageSubpaths,
  renderSubpath,
} from "./write-subpaths.mjs";

const packageDirectory = resolve(import.meta.dirname, "..");

/** Every name the barrel exports, as TypeScript sees it: name → is a type only. */
function barrelExports() {
  const configPath = join(packageDirectory, "tsconfig.json");
  const config = ts.getParsedCommandLineOfConfigFile(configPath, {}, {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic(diagnostic) {
      throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n"));
    },
  });
  const indexPath = join(packageDirectory, "src/index.ts");
  const program = ts.createProgram([indexPath], config.options);
  const checker = program.getTypeChecker();
  const moduleSymbol = checker.getSymbolAtLocation(program.getSourceFile(indexPath));
  return new Map(
    checker.getExportsOfModule(moduleSymbol).map((symbol) => {
      const target =
        symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
      return [symbol.name, (target.flags & ts.SymbolFlags.Value) === 0];
    }),
  );
}

test("the subpaths export every barrel name once, as a value or a type like the barrel", async () => {
  const expected = barrelExports();
  const actual = new Map();
  for (const subpath of await packageSubpaths(packageDirectory)) {
    const names = [
      ...subpath.modules.flatMap(({ names }) => names.map((name) => [name, false])),
      ...subpath.types.map((name) => [name, true]),
    ];
    for (const [name, isType] of names) {
      assert.ok(!actual.has(name), `${name} is in two subpaths`);
      actual.set(name, isType);
    }
  }
  const missing = [...expected.keys()].filter((name) => !actual.has(name));
  const extra = [...actual.keys()].filter((name) => !expected.has(name));
  assert.deepEqual({ extra, missing }, { extra: [], missing: [] });
  const wrongKind = [...expected].filter(([name, isType]) => actual.get(name) !== isType);
  assert.deepEqual(wrongKind, [], "value/type kind differs from the barrel");
  assert.ok(expected.size > 500, `only ${expected.size} barrel names found`);
});

test("the source and the published exports map both serve package.json, so a tool can read the installed version", async () => {
  const manifest = JSON.parse(await readFile(join(packageDirectory, "package.json"), "utf8"));

  assert.equal(manifest.exports["./package.json"], "./package.json");
  assert.equal(manifest.publishConfig.exports["./package.json"], "./package.json");
});

test("one subpath per component, theme and primitive module", async () => {
  const names = (await packageSubpaths(packageDirectory)).map(({ name }) => name);
  for (const name of ["button", "card", "theme", "glass-surface", "use-reduced-motion"]) {
    assert.ok(names.includes(name), `missing subpath ${name}`);
  }
});

test("reads every export form a component module uses", () => {
  const names = moduleExports(
    [
      'import { View, type ViewProps } from "react-native";',
      "type LocalProps = ViewProps & { tone?: string };",
      "interface Options { a: number }",
      "function Box() { return null; }",
      "const helper = 1;",
      "export const constant = 2;",
      "export function direct() {}",
      "export type Direct = string;",
      "export { Box, helper as renamed, View };",
      "export type { Options };",
      "export { LocalProps };",
      'export { type Other, value } from "./other";',
    ].join("\n"),
    "fixture.tsx",
  );
  assert.deepEqual(names, [
    { isType: false, name: "constant" },
    { isType: false, name: "direct" },
    { isType: true, name: "Direct" },
    { isType: false, name: "Box" },
    { isType: false, name: "renamed" },
    { isType: false, name: "View" },
    { isType: true, name: "Options" },
    { isType: true, name: "LocalProps" },
    { isType: true, name: "Other" },
    { isType: false, name: "value" },
  ]);
});

test("throws on export shapes a subpath cannot mirror by name", () => {
  for (const source of [
    'export * from "./other";',
    "export default function Box() {}",
    "export = {};",
    "export { missing };",
  ]) {
    assert.throws(() => moduleExports(source, "fixture.tsx"), /fixture\.tsx/, source);
  }
});

const component = (name) => `export * from "./components/atoms/${name}/${name}";`;
const reader = (sources) => async (specifier) => sources[specifier] ?? "export const x = 1;";

test("groups theme modules into one subpath and renders .js and .d.ts", async () => {
  const subpaths = await collectSubpaths(
    [
      component("button"),
      'export { ThemeProvider } from "./theme/theme-provider";',
      'export type { ThemeProviderProps } from "./theme/theme-provider";',
      'export { GlassAvailabilityProvider } from "./theme/glass-availability";',
      'export type { Material } from "./primitives/material";',
    ].join("\n"),
    reader({
      "./components/atoms/button/button":
        "function Button() {}\ntype ButtonProps = {};\nexport { Button };\nexport type { ButtonProps };",
    }),
  );
  assert.deepEqual(
    subpaths.map(({ name }) => name),
    ["button", "material", "theme"],
  );
  const [button, material, theme] = subpaths.map(renderSubpath);
  assert.match(button.module, /^export \{ Button \} from "\.\.\/components\/atoms\/button\/button\.js";$/m);
  assert.match(button.declarations, /^export \{ Button, type ButtonProps \} from "\.\.\/index\.js";$/m);
  assert.match(material.module, /^export \{\};$/m);
  assert.match(theme.module, /theme\/theme-provider\.js";\nexport \{ GlassAvailabilityProvider \}/);
  assert.match(theme.declarations, /ThemeProvider, GlassAvailabilityProvider, type ThemeProviderProps/);
});

test("throws on a barrel line it cannot map to a subpath", async () => {
  for (const [barrel, error] of [
    ['export * from "./primitives/accessibility";', /unsupported export/],
    ['export { x } from "./lib/other";', /unsupported export/],
    ['export * from "./components/atoms/button/button-frame";', /<level>\/<name>\/<name>/],
    ['import { x } from "./a";', /unsupported statement/],
    [`${component("selection")}\nexport type { SelectionKey } from "./primitives/selection";`, /both a component/],
    [`${component("one")}\n${component("two")}`, /exported by both one and two/],
  ]) {
    await assert.rejects(collectSubpaths(barrel, reader({})), error, barrel);
  }
});
