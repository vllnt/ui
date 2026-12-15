import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";

import type { Plugin } from "esbuild";

import { findRendererDependencyViolations } from "../../../../scripts/renderer-dependencies.ts";
import { checkRendererDeclarations } from "./declarations.ts";
import {
  isComputedSpecifier,
  moduleSpecifiers,
  packageNameOf,
} from "./module-edges.mjs";
import { assertStandaloneStyles } from "./size.ts";

export const rendererTargets = {
  wc: { peer: undefined, tools: [] },
  vue: { peer: "vue", tools: [] },
  svelte: { peer: "svelte", tools: ["@sveltejs/vite-plugin-svelte"] },
  solid: { peer: "solid-js", tools: ["@babel/core", "babel-preset-solid"] },
} as const;

export type RendererTarget = keyof typeof rendererTargets;
export const targetNames = Object.keys(rendererTargets) as RendererTarget[];

/**
 * The targets cleared for publish, with the range each peer must declare. Their peer is required.
 * Every other target keeps an optional peer pinned to the version it was tested with.
 */
export const publishedPeers: Readonly<Partial<Record<RendererTarget, string>>> = { vue: "^3.5.0" };

type Dependencies = Record<string, string>;
type ExportTarget = string | Record<string, string>;
interface Manifest {
  name: string;
  exports: Record<string, ExportTarget>;
  types: string;
  dependencies?: Dependencies;
  optionalDependencies?: Dependencies;
  peerDependencies?: Dependencies;
  peerDependenciesMeta?: Record<string, { optional: boolean }>;
  devDependencies?: Dependencies;
  bundledDependencies?: unknown;
  bundleDependencies?: unknown;
}

export async function readRendererManifest(
  directory: string,
  target: RendererTarget,
) {
  const manifest = JSON.parse(
    await readFile(join(directory, "package.json"), "utf8"),
  ) as Manifest;
  const { peer, tools } = rendererTargets[target];
  assert.equal(manifest.name, `@vllnt/ui-${target}`);
  assert.deepEqual(manifest.dependencies ?? {}, {});
  assert.deepEqual(manifest.optionalDependencies ?? {}, {});
  assert.equal(manifest.bundledDependencies, undefined);
  assert.equal(manifest.bundleDependencies, undefined);
  assert.deepEqual(
    Object.keys(manifest.peerDependencies ?? {}),
    peer ? [peer] : [],
  );
  const range = publishedPeers[target];
  assert.deepEqual(
    manifest.peerDependenciesMeta ?? {},
    peer && !range ? { [peer]: { optional: true } } : {},
  );
  if (peer && range) assert.equal(manifest.peerDependencies?.[peer], range);
  const approved = new Set<string>(peer ? [peer, ...tools] : tools);
  assert.deepEqual(
    findRendererDependencyViolations(manifest, (name) => !approved.has(name)),
    [],
  );
  assert.deepEqual(
    findRendererDependencyViolations(
      { peerDependencies: manifest.peerDependencies },
      (name) => name !== peer,
    ),
    [],
  );
  return manifest;
}

type SvelteBlock = { content: { start: number; end: number } };

export function loadSvelteCompiler(packagesDirectory: string) {
  const require = createRequire(
    join(packagesDirectory, "ui-svelte/package.json"),
  );
  return require("svelte/compiler") as {
    parse(
      input: string,
      options: { modern: true },
    ): { instance?: SvelteBlock; module?: SvelteBlock; css?: SvelteBlock };
    compile(
      input: string,
      options: { filename: string; generate: "client" | "server"; dev?: boolean },
    ): { js: { code: string }; css: { code: string } | null; warnings: { code: string; message: string }[] };
  };
}

type SvelteCompiler = ReturnType<typeof loadSvelteCompiler>;

export function svelteBundlePlugin(
  compiler: SvelteCompiler,
  generate: "client" | "server" = "client",
): Plugin {
  return {
    name: "compile-packed-svelte",
    setup(build) {
      build.onLoad({ filter: /\.svelte$/ }, async ({ path }) => ({
        contents: compiler.compile(await readFile(path, "utf8"), {
          filename: path,
          generate,
        }).js.code,
        loader: "js",
        resolveDir: dirname(path),
      }));
    },
  };
}

const declaration = /\.d\.[cm]?ts$/;
const scriptFile = /\.[cm]?[jt]sx?$/;
const runtimeFile = /\.(?:[cm]?js|svelte)$/;

function localEdgeExists(files: Set<string>, file: string, specifier: string) {
  if (!/^\.\.?\//.test(specifier) || /[?#%\\]/.test(specifier)) return false;
  const target = resolve(dirname(file), specifier);
  const extensions = declaration.test(file)
    ? [".d.ts", ".d.mts", ".d.cts"]
    : [".js", ".mjs", ".cjs"];
  const candidates = [
    target,
    ...extensions.flatMap((ext) => [
      `${target}${ext}`,
      join(target, `index${ext}`),
    ]),
  ];
  if (declaration.test(file))
    candidates.push(target.replace(/\.([cm]?)js$/, ".d.$1ts"));
  return candidates.some((candidate) => files.has(candidate));
}

function edgesIn(
  file: string,
  contents: string,
  svelte: SvelteCompiler | undefined,
) {
  if (!file.endsWith(".svelte"))
    return { specifiers: moduleSpecifiers(file, contents), css: undefined };
  assert.ok(svelte, `Unexpected Svelte source in ${file}.`);
  const { instance, module, css: style } = svelte.parse(contents, { modern: true });
  const sourceEdges = [instance, module].flatMap((script) =>
    script
      ? moduleSpecifiers(
          `${file}.ts`,
          contents.slice(script.content.start, script.content.end),
        )
      : [],
  );
  const { js, css } = svelte.compile(contents, {
    filename: file,
    generate: "client",
  });
  return {
    specifiers: [...sourceEdges, ...moduleSpecifiers(`${file}.js`, js.code)],
    // Svelte can emit CSS inside the JS bundle, leaving no separate output.
    css: css?.code ?? (style && contents.slice(style.content.start, style.content.end)),
  };
}

/** Scan every shipped module, including chunks, Svelte source and declarations. */
export async function assertRendererIsolation(
  directory: string,
  target: RendererTarget,
  packagesDirectory: string,
  peerDirectory: string | undefined,
  svelte?: SvelteCompiler,
) {
  const manifest = await readRendererManifest(directory, target);
  const entries = await readdir(directory, {
    recursive: true,
    withFileTypes: true,
  });
  assert.ok(
    entries.every(
      (entry) => !entry.isSymbolicLink() && entry.name !== "node_modules",
    ),
    `${manifest.name} ships a symlink or node_modules.`,
  );
  const files = new Set(
    entries
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name))
      .sort(),
  );
  for (const required of [".", "./badge", "./styles.css"]) {
    assert.ok(
      manifest.exports?.[required],
      `${manifest.name} is missing export ${required}.`,
    );
  }
  const exportFiles = (entry: ExportTarget) =>
    typeof entry === "string" ? [entry] : Object.values(entry);
  for (const name of Object.keys(manifest.exports).filter((key) => key !== "./styles.css")) {
    const outputs = exportFiles(manifest.exports[name]);
    assert.ok(
      outputs.some((file) => runtimeFile.test(file)) &&
        outputs.some((file) => declaration.test(file)),
      `${manifest.name} export ${name} needs runtime and declaration entries.`,
    );
  }
  const exportedFiles = [
    ...new Set([
      manifest.types,
      ...Object.values(manifest.exports).flatMap(exportFiles),
    ]),
  ];
  for (const output of exportedFiles) {
    assert.ok(
      typeof output === "string" &&
        output.startsWith("./") &&
        files.has(resolve(directory, output)),
      `${manifest.name} export ${output} is missing from its tarball.`,
    );
  }

  const peer = rendererTargets[target].peer;
  const stylesheets = [];
  const declarations = [];
  for (const file of files) {
    const label = `${manifest.name} ${relative(directory, file)}`;
    if (file.endsWith(".css")) {
      const css = await readFile(file, "utf8");
      assertStandaloneStyles(css, label);
      stylesheets.push(css);
      continue;
    }
    if (!scriptFile.test(file) && !file.endsWith(".svelte")) continue;
    if (declaration.test(file)) declarations.push(file);
    const source = await readFile(file, "utf8");
    const { specifiers, css } = edgesIn(file, source, svelte);
    if (css) {
      assertStandaloneStyles(css, `${label} compiled CSS`);
      stylesheets.push(css);
    }
    for (const specifier of specifiers) {
      if (isComputedSpecifier(specifier)) {
        throw new Error(`${label}: unresolvable import edge ${JSON.stringify(specifier)}. Use a literal module specifier.`);
      }
      if (
        (peer && packageNameOf(specifier) === peer) ||
        localEdgeExists(files, file, specifier)
      )
        continue;
      throw new Error(
        `${label}: forbidden ${declaration.test(file) ? "type" : "runtime"} import edge ${JSON.stringify(specifier)}.`,
      );
    }
  }
  await checkRendererDeclarations(
    directory,
    files,
    declarations,
    peer,
    peerDirectory,
    resolve(packagesDirectory, "../node_modules/.pnpm"),
  );
  return {
    manifest,
    stylesheets,
    runtimeEntries: exportedFiles.filter((file) => runtimeFile.test(file)),
  };
}
