import { readdirSync, readFileSync } from "node:fs";

import ts from "typescript";

import { findRendererDependencyViolations } from "../../../scripts/renderer-dependencies";

const sourceDirectory = new URL("../src/", import.meta.url);

const sourceExtension = /\.[cm]?[jt]sx?$/;
const testFile = /\.test(?:-d)?\.[cm]?[jt]sx?$/;

/** Renderers, renderer toolkits and 3D engines ui-core must never load. */
const renderers = [
  "react",
  "react-dom",
  "react-native",
  "tamagui",
  "vue",
  "svelte",
  "solid-js",
  "babel-preset-solid",
  "three",
  "@vllnt/ui-wc",
  "@vllnt/ui-vue",
  "@vllnt/ui-svelte",
  "@vllnt/ui-solid",
];
const rendererScopes = [
  "@tamagui/",
  "@vue/",
  "@sveltejs/",
  "@solidjs/",
  "@react-three/",
];
const rendererWorkspacePath = /(?:^|\/)ui-(?:wc|vue|svelte|solid)(?:\/|$)/;

const isRenderer = (specifier: string): boolean =>
  renderers.some(
    (name) => specifier === name || specifier.startsWith(`${name}/`),
  ) ||
  rendererScopes.some((scope) => specifier.startsWith(scope)) ||
  rendererWorkspacePath.test(specifier);

/** `import()` and `require()` calls whose argument is not a plain string, so no tool can read the module name. */
function computedSpecifiers(source: string, fileName: string): string[] {
  const file = ts.createSourceFile(
    fileName,
    source,
    ts.ScriptTarget.Latest,
    true,
  );
  const found: string[] = [];
  const visit = (node: ts.Node): void => {
    if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) &&
          node.expression.text === "require"))
    ) {
      const [argument] = node.arguments;
      if (argument === undefined || !ts.isStringLiteral(argument)) {
        found.push(`<computed ${argument?.getText(file) ?? "nothing"}>`);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

/**
 * Every module a file names: static and dynamic imports, re-exports,
 * `require` calls, `import x = require`, `/// <reference types>` and
 * `/// <reference path>`, plus a `<computed …>` entry for any import or
 * require whose module name comes from runtime code.
 */
function moduleReferences(source: string, fileName: string): string[] {
  const info = ts.preProcessFile(source, true, true);
  return [
    ...[
      ...info.importedFiles,
      ...info.typeReferenceDirectives,
      ...info.referencedFiles,
    ].map((reference) => reference.fileName),
    ...computedSpecifiers(source, fileName),
  ];
}

/** The references a shipped source file may not make: anything not relative. */
const forbiddenInSource = (source: string, fileName: string): string[] =>
  moduleReferences(source, fileName).filter(
    (specifier) => !specifier.startsWith(".") || isRenderer(specifier),
  );

/** The references a test file may not make: renderers and computed names. */
const forbiddenInTest = (source: string, fileName: string): string[] =>
  moduleReferences(source, fileName).filter(
    (specifier) => isRenderer(specifier) || specifier.startsWith("<computed"),
  );

const forbidden = (source: string, fileName: string): string[] =>
  testFile.test(fileName)
    ? forbiddenInTest(source, fileName)
    : forbiddenInSource(source, fileName);

/** Whether `source` imports `sibling`, with or without a file extension. */
const importsSibling = (
  source: string,
  fileName: string,
  sibling: string,
): boolean =>
  moduleReferences(source, fileName)
    .map((specifier) => specifier.replace(sourceExtension, ""))
    .includes(sibling);

const files = readdirSync(sourceDirectory, { recursive: true })
  .map(String)
  .filter((file) => sourceExtension.test(file));

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const manifest: unknown = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
);

describe("@vllnt/ui-core stays renderer-free", () => {
  it("scans every script file, tests included", () => {
    expect(files).toEqual(
      expect.arrayContaining([
        "index.ts",
        "generated/design-tokens.ts",
        "renderer-free.test.ts",
        "intents.ts",
        "intent-target.ts",
        "ring.ts",
        "scene.ts",
        "spatial.ts",
      ]),
    );
  });

  it.each(files)("%s loads no forbidden module", (file) => {
    const source = readFileSync(new URL(file, sourceDirectory), "utf8");
    expect(forbidden(source, file)).toEqual([]);
  });

  it.each([
    ["scene.ts", "./spatial"],
    ["spatial.ts", "./scene"],
    ["ring.ts", "./spatial"],
    ["ring.ts", "./scene"],
    ["ring.ts", "./intent-target"],
    ["intent-target.ts", "./spatial"],
    ["intent-target.ts", "./scene"],
    ["intent-target.ts", "./ring"],
  ])(
    "%s does not import %s, so one subpath never loads the other",
    (file, other) => {
      const source = readFileSync(new URL(file, sourceDirectory), "utf8");
      expect(importsSibling(source, file, other)).toBe(false);
    },
  );

  it("declares no runtime, peer or optional dependency, and no renderer as a dev dependency", () => {
    expect(isRecord(manifest)).toBe(true);
    if (!isRecord(manifest)) return;
    expect(findRendererDependencyViolations(manifest, isRenderer)).toEqual([]);
    expect(manifest.dependencies).toBeUndefined();
    expect(manifest.peerDependencies).toBeUndefined();
    expect(manifest.optionalDependencies).toBeUndefined();
  });
});

describe("the renderer guard catches", () => {
  it.each([
    ["npm:vue@3.5.47", "renderer dependency"],
    ["npm:@vue/compiler-dom@3.5.47", "renderer dependency"],
    [
      "https://registry.npmjs.org/vue/-/vue-3.5.47.tgz",
      "unresolvable specifier",
    ],
    ["vue-3.5.47.tgz", "unresolvable specifier"],
    ["1.2.3+build.tgz", "unresolvable specifier"],
    ["git+https://example.invalid/vendor/repo.git", "unresolvable specifier"],
    ["github:vendor/repo", "unresolvable specifier"],
    ["file:../vendor", "unresolvable specifier"],
    ["link:../vendor", "unresolvable specifier"],
    ["portal:../vendor", "unresolvable specifier"],
    ["patch:vendor@1.2.3#./fix.patch", "unresolvable specifier"],
  ])("%s in devDependencies", (specifier, reason) => {
    const manifest = { devDependencies: { "view-runtime": specifier } };
    expect(findRendererDependencyViolations(manifest, isRenderer)).toEqual([
      {
        field: "devDependencies",
        name: "view-runtime",
        reason,
        specifier,
      },
    ]);
  });

  it.each([
    "a.ts",
    "a.tsx",
    "a.js",
    "a.jsx",
    "a.mjs",
    "a.cjs",
    "a.mts",
    "a.cts",
  ])("a %s file", (file) => {
    expect(sourceExtension.test(file)).toBe(true);
  });

  it.each([
    ["a static import", 'import { View } from "react-native";', "react-native"],
    ["a Vue import", 'import { h } from "vue";', "vue"],
    ["a three import", 'import * as THREE from "three";', "three"],
    [
      "a three subpath import",
      'import { OrbitControls } from "three/examples/jsm/controls/OrbitControls";',
      "three/examples/jsm/controls/OrbitControls",
    ],
    [
      "a React Three Fiber import",
      'import { Canvas } from "@react-three/fiber";',
      "@react-three/fiber",
    ],
    [
      "a React Three Drei import",
      'import { Html } from "@react-three/drei";',
      "@react-three/drei",
    ],
    [
      "a Svelte compiler import",
      'import { compile } from "svelte/compiler";',
      "svelte/compiler",
    ],
    [
      "a Solid import",
      'import { render } from "solid-js/web";',
      "solid-js/web",
    ],
    [
      "a WC package import",
      'import { defineBadge } from "@vllnt/ui-wc/badge";',
      "@vllnt/ui-wc/badge",
    ],
    [
      "a renderer workspace import",
      'import "../../ui-vue/src/index";',
      "../../ui-vue/src/index",
    ],
    ["a type-only import", 'import type { FC } from "react";', "react"],
    ["a re-export", 'export * from "react-dom/client";', "react-dom/client"],
    [
      "a JSX file's import",
      'import { View } from "tamagui";\nexport const A = () => <View />;',
      "tamagui",
    ],
    [
      "import x = require",
      'import ReactNative = require("react-native");',
      "react-native",
    ],
    ["a plain require", 'const React = require("react");', "react"],
    [
      "a type reference",
      '/// <reference types="react" />\nexport {};',
      "react",
    ],
    [
      "a template-string dynamic import",
      "export const load = () => import(`react-dom`);",
      "react-dom",
    ],
    [
      "a computed dynamic import",
      'const name = "react";\nexport const load = () => import(`${name}-native`);',
      "<computed `${name}-native`>",
    ],
    [
      "a computed require",
      'const name = "react";\nrequire(name);',
      "<computed name>",
    ],
  ])("%s", (_case, source, specifier) => {
    expect(forbidden(source, "fixture.tsx")).toContain(specifier);
    expect(forbidden(source, "fixture.test.tsx")).toContain(specifier);
  });

  it.each([
    'import { a } from "./spatial";',
    'import "./spatial.js";',
    'import { a } from "./spatial.ts";',
    'import type { A } from "./spatial.js";',
    'export * from "./spatial.js";',
    'export const load = () => import("./spatial.js");',
  ])("a sibling import: %s", (source) => {
    expect(importsSibling(source, "fixture.ts", "./spatial")).toBe(true);
  });

  it.each([
    'import { a } from "./intents";',
    'import { a } from "./intents.js";',
    'import { a } from "./spatial-events";',
    'import { a } from "./spatial-events.js";',
    'import { a } from "../spatial.js";',
  ])("no sibling import: %s", (source) => {
    expect(importsSibling(source, "fixture.ts", "./spatial")).toBe(false);
  });

  it("allows relative imports in source and non-renderer packages in tests", () => {
    expect(forbidden('import { a } from "./a";', "fixture.ts")).toEqual([]);
    expect(
      forbidden('import { it } from "vitest";', "fixture.test.ts"),
    ).toEqual([]);
    expect(forbidden('import { it } from "vitest";', "fixture.ts")).toEqual([
      "vitest",
    ]);
  });

  it("matches renderer packages, scopes and subpaths", () => {
    expect(
      [
        "react/jsx-runtime",
        "@tamagui/core",
        "@vue/compiler-dom",
        "@sveltejs/vite-plugin-svelte",
        "@vllnt/ui-svelte",
        "@vllnt/ui-solid/badge",
        "three",
        "three/examples/jsm/controls/OrbitControls",
        "@react-three/drei",
        "react-native-svg",
        "reactive",
        "three-stdlib",
        "threejs-helpers",
      ].map(isRenderer),
    ).toEqual([
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      false,
      false,
      false,
      false,
    ]);
  });
});
