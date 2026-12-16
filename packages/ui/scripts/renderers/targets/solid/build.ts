import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFile, cp, mkdir, readFile, realpath, symlink, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

import { build, type Plugin, transform } from "esbuild";

import { buildRendererStyles, bundleBadgeResolver } from "../../build.ts";
import { packRenderer } from "../../pack.ts";
import { recipeClasses } from "../emit.ts";
import { assertBuildSources, checkGrowthBoundaries, measureEntries } from "../measure.ts";
import { generated, generation } from "./generate.ts";

const ui = resolve(import.meta.dirname, "../../../..");
const entries = ["index", "badge"];

/** The installed Solid the package builds and type-checks against, by its real path so Solid's own dependencies resolve beside it. */
export function solidPeer() {
  return realpath(join(ui, "../ui-solid/node_modules/solid-js"));
}

interface Babel {
  transformAsync(code: string, options: object): Promise<{ code?: string | null } | null>;
}

/**
 * Compile the TSX of a consumer fixture the way a Solid app does: esbuild strips the types and leaves the JSX,
 * then babel-preset-solid compiles the JSX for the DOM. Both tools come from the Solid package's own install.
 */
export function solidJsxPlugin(): Plugin {
  const require = createRequire(join(ui, "../ui-solid/package.json"));
  const babel: Babel = require("@babel/core");
  const preset: unknown = require("babel-preset-solid");
  return {
    name: "compile-solid-jsx",
    setup(builder) {
      builder.onLoad({ filter: /\.tsx$/ }, async ({ path }) => {
        const { code } = await transform(await readFile(path, "utf8"), { loader: "tsx", jsx: "preserve", sourcefile: path });
        const compiled = await babel.transformAsync(code, {
          filename: path,
          babelrc: false,
          configFile: false,
          presets: [[preset, { generate: "dom", hydratable: false }]],
        });
        assert.ok(compiled?.code, `babel-preset-solid produced no code for ${path}`);
        return { contents: compiled.code, loader: "js" };
      });
    },
  };
}

/** Bundle the generated sources. Solid stays external: it is the package's only peer. */
export async function bundleSolid(directory: string) {
  const source = join(directory, "ui-solid");
  const src = join(source, "src");
  const dist = join(source, "dist");
  await mkdir(join(source, "node_modules"), { recursive: true });
  await symlink(await solidPeer(), join(source, "node_modules/solid-js"), "dir");
  await cp(generated, src, { recursive: true });
  await copyFile(join(generated, "../../package.json"), join(source, "package.json"));
  const resolver = await bundleBadgeResolver();
  await writeFile(join(src, "recipe-runtime.js"), resolver.code);
  const { metafile } = await build({
    absWorkingDir: source,
    entryPoints: entries.map((name) => `src/${name}.ts`),
    outdir: dist,
    bundle: true,
    splitting: true,
    format: "esm",
    platform: "browser",
    external: ["solid-js"],
    metafile: true,
    minify: true,
  });
  return { source, dist, resolver, metafile };
}

export async function buildSolid(directory: string) {
  await generation(true);
  const { source, dist, resolver, metafile } = await bundleSolid(directory);
  assertBuildSources(metafile, ["badge", "button", "heading", "index", "slot"]
    .map((name) => `src/${name}.ts`).concat("src/recipe-runtime.js"), "Solid");
  execFileSync(process.execPath, [join(ui, "node_modules/typescript/bin/tsc"),
    "--strict", "--target", "es2022", "--module", "esnext", "--moduleResolution", "bundler",
    "--declaration", "--emitDeclarationOnly", "--outDir", dist, ...entries.map((name) => `src/${name}.ts`),
  ], { cwd: source, stdio: "inherit" });
  const stylesheet = await buildRendererStyles(dist, recipeClasses);
  return { source, stylesheet, builds: [resolver, { workingDirectory: source, metafile }] as const };
}

export async function packSolid(directory: string) {
  const { source, builds } = await buildSolid(directory);
  const packed = join(directory, "packed");
  const sizes = await packRenderer("solid", source, packed, resolve(ui, ".."), builds);
  console.log(sizes.join("\n"));
  const packageDirectory = join(packed, "package");
  await checkGrowthBoundaries(packageDirectory, join(directory, "size-probe"), "@vllnt/ui-solid", "solid-js");
  return { packageDirectory, tarball: join(packed, "renderer.tgz"), sizes };
}

/** Inspect the production split graph and measure each entry the same way as the size gate. */
export async function measureSolid(directory: string) {
  const { source, stylesheet, builds: [, { metafile }] } = await buildSolid(directory);
  console.log(stylesheet);
  await measureEntries(source, metafile, entries, "solid-js");
}
