import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { findRendererDependencyViolations } from "../../../../scripts/renderer-dependencies";
import { publishedPeers, rendererTargets, targetNames } from "./isolation.ts";

interface Manifest {
  readonly name?: string;
  readonly private?: boolean;
  readonly type?: string;
  readonly types?: string;
  readonly exports?: Readonly<Record<string, unknown>>;
  readonly sideEffects?: readonly string[];
  readonly dependencies?: Readonly<Record<string, string>>;
  readonly optionalDependencies?: Readonly<Record<string, string>>;
  readonly peerDependencies?: Readonly<Record<string, string>>;
  readonly peerDependenciesMeta?: Readonly<Record<string, { readonly optional?: boolean }>>;
  readonly devDependencies?: Readonly<Record<string, string>>;
  readonly bundleDependencies?: unknown;
  readonly bundledDependencies?: unknown;
  readonly publishConfig?: Manifest;
}

const stableVersion = /^\d+\.\d+\.\d+$/;
const cssEntry = "./dist/styles.css";

function readManifest(directory: string): Manifest {
  const path = new URL(`../../../${directory}/package.json`, import.meta.url);
  return JSON.parse(readFileSync(path, "utf8")) as Manifest;
}

/** Whether a stable version satisfies a caret range such as ^3.5.0, for a major of 1 or more. */
function satisfiesCaret(version: string, range: string): boolean {
  assert.match(range, /^\^[1-9]\d*\.\d+\.\d+$/);
  const [major = 0, minor = 0, patch = 0] = range.slice(1).split(".").map(Number);
  const [vMajor = 0, vMinor = 0, vPatch = 0] = version.split(".").map(Number);
  return vMajor === major && (vMinor > minor || (vMinor === minor && vPatch >= patch));
}

for (const target of targetNames) {
  const { peer, tools } = rendererTargets[target];
  const range = publishedPeers[target];
  const subpaths = target === "vue" ? ["badge", "button", "heading"] : ["badge"];
  test(`ui-${target} is private and has the planned ESM, type and CSS entries`, () => {
    const manifest = readManifest(`ui-${target}`);
    assert.equal(manifest.name, `@vllnt/ui-${target}`);
    assert.equal(manifest.private, true);
    assert.equal(manifest.publishConfig, undefined);
    assert.equal(manifest.type, "module");
    assert.equal(manifest.types, "./dist/index.d.ts");
    assert.deepEqual(manifest.sideEffects, [cssEntry]);
    assert.deepEqual(Object.keys(manifest.exports ?? {}).sort(), [".", ...subpaths.map((name) => `./${name}`), "./styles.css"]);
    assert.equal(manifest.exports?.["./styles.css"], cssEntry);

    const root = {
      types: "./dist/index.d.ts",
      ...(target === "svelte" && { svelte: "./dist/index.js" }),
      import: "./dist/index.js",
    };
    assert.deepEqual(Object.entries(manifest.exports?.["."] ?? {}), Object.entries(root), ".");
    for (const name of subpaths) {
      const subpath = {
        types: `./dist/${name}.d.ts`,
        ...(target === "svelte" ? { svelte: "./dist/Badge.svelte" } : { import: `./dist/${name}.js` }),
      };
      assert.deepEqual(Object.entries(manifest.exports?.[`./${name}`] ?? {}), Object.entries(subpath), `./${name}`);
    }
  });

  test(`ui-${target} declares only its peer and approved tooling`, () => {
    const manifest = readManifest(`ui-${target}`);
    assert.deepEqual(manifest.dependencies ?? {}, {});
    assert.deepEqual(manifest.optionalDependencies ?? {}, {});
    assert.equal(manifest.bundleDependencies, undefined);
    assert.equal(manifest.bundledDependencies, undefined);
    assert.deepEqual(Object.keys(manifest.peerDependencies ?? {}), peer ? [peer] : []);
    assert.deepEqual(manifest.peerDependenciesMeta ?? {}, peer && !range ? { [peer]: { optional: true } } : {});
    assert.deepEqual(Object.keys(manifest.devDependencies ?? {}).sort(), peer ? [peer, ...tools].sort() : []);

    for (const [name, version] of Object.entries(manifest.devDependencies ?? {})) {
      assert.match(version, stableVersion, name);
    }
    if (peer) assert.equal(manifest.peerDependencies?.[peer], range ?? manifest.devDependencies?.[peer]);
    if (peer && range) assert.ok(satisfiesCaret(manifest.devDependencies?.[peer] ?? "", range), `${peer} must satisfy ${range}`);
  });
}

const forbiddenRenderer = /(?:ui-(?:wc|vue|svelte|solid)|@(?:vue|sveltejs|solidjs)\/|(?:^|[/"@])(?:vue|svelte|solid-js|babel-preset-solid)(?:[/"@]|$))/;

function assertReactRendererIsolation(react: Manifest): void {
  for (const manifest of [react, react.publishConfig]) {
    if (!manifest) continue;
    assert.deepEqual(
      findRendererDependencyViolations(manifest, (name) => forbiddenRenderer.test(name)),
      [],
    );
    assert.doesNotMatch(JSON.stringify(manifest.peerDependenciesMeta ?? {}), forbiddenRenderer);
    assert.doesNotMatch(JSON.stringify(manifest.exports ?? {}), forbiddenRenderer);
  }
}

test("the React package keeps its peers and exposes no new renderer", () => {
  const react = readManifest("ui");
  assertReactRendererIsolation(react);
  for (const peer of ["react", "react-dom"]) {
    assert.ok(react.peerDependencies?.[peer], peer);
    assert.notEqual(react.peerDependenciesMeta?.[peer]?.optional, true, peer);
  }
});

test("the React manifest allows registry and workspace selectors", () => {
  assertReactRendererIsolation({
    devDependencies: {
      "exact-version": "1.2.3",
      "caret-range": "^1.2.3",
      "comparator-range": ">=1 <2",
      "hyphen-range": "1.2 - 2.3",
      "alternative-range": "^1.2.3 || ^2",
      "any-version": "*",
      "dist-tag": "next",
      "registry-alias": "npm:@example/tool@next",
      "workspace-range": "workspace:^1.2.3",
      "workspace-shorthand": "workspace:^",
    },
  });
});

for (const [field, specifier, reason] of [
  ["dependencies", "npm:vue@3.5.47", "renderer dependency"],
  ["devDependencies", "npm:vue@3.5.47", "renderer dependency"],
  ["optionalDependencies", "npm:@vue/compiler-dom@3.5.47", "renderer dependency"],
  ["peerDependencies", "workspace:@vllnt/ui-vue@*", "unresolvable specifier"],
  ["devDependencies", "workspace:../ui-vue", "unresolvable specifier"],
  ["devDependencies", "https://registry.npmjs.org/vue/-/vue-3.5.47.tgz", "unresolvable specifier"],
  ["devDependencies", "vue-3.5.47.tgz", "unresolvable specifier"],
  ["devDependencies", "1.2.3+build.tgz", "unresolvable specifier"],
  ["devDependencies", "git+https://example.invalid/vendor/repo.git", "unresolvable specifier"],
  ["devDependencies", "github:vendor/repo", "unresolvable specifier"],
  ["devDependencies", "file:../vendor", "unresolvable specifier"],
  ["devDependencies", "link:../vendor", "unresolvable specifier"],
  ["devDependencies", "portal:../vendor", "unresolvable specifier"],
  ["devDependencies", "patch:vendor@1.2.3#./fix.patch", "unresolvable specifier"],
] as const) {
  test(`the React manifest rejects ${specifier} in ${field}`, () => {
    const react = readManifest("ui");
    assert.throws(
      () =>
        assertReactRendererIsolation({
          ...react,
          [field]: { ...react[field], "view-runtime": specifier },
        }),
      { actual: [{ field, name: "view-runtime", specifier, reason }] },
    );
  });
}
