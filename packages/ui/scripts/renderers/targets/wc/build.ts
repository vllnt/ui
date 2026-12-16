import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFile, cp, mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

import { build, transform } from "esbuild";

import { buildRendererStyles, bundleBadgeResolver } from "../../build.ts";
import { packRenderer } from "../../pack.ts";
import { recipeClasses } from "../emit.ts";
import { assertBuildSources, checkGrowthBoundaries, measureEntries } from "../measure.ts";
import { generated, generation } from "./generate.ts";

const ui = resolve(import.meta.dirname, "../../../..");
const entries = ["index", "badge"];
const hostRule = "vllnt-badge,vllnt-heading,vllnt-button{display:contents}";

/** The bundle's private protocol keys all end in `_`, so the build renames them and nothing else. */
export const mangled = /_$/;

/** Mangling renames a key everywhere, so it must never reach a key that bundled library code owns. */
export async function assertMangleSafe(code: string, pattern: RegExp) {
  const { mangleCache } = await transform(code, { loader: "js", mangleProps: pattern, mangleQuoted: true, mangleCache: {} });
  const owned = Object.keys(mangleCache).sort();
  assert.deepEqual(owned, [], `Mangling would rename property keys of bundled library code: ${owned.join(", ")}`);
}

/** Bundle the generated sources. The shipped build mangles the protocol keys. A build without a pattern is the reference twin. */
export async function bundleWC(directory: string, mangleProps?: RegExp) {
  const source = join(directory, "ui-wc");
  const src = join(source, "src");
  const dist = join(source, "dist");
  await mkdir(source);
  await cp(generated, src, { recursive: true });
  await copyFile(join(generated, "../../package.json"), join(source, "package.json"));
  const resolver = await bundleBadgeResolver();
  if (mangleProps) await assertMangleSafe(resolver.code, mangleProps);
  await writeFile(join(src, "recipe-runtime.js"), resolver.code);
  const { metafile } = await build({
    absWorkingDir: source,
    entryPoints: entries.map((name) => `src/${name}.ts`),
    outdir: dist,
    bundle: true,
    splitting: true,
    format: "esm",
    platform: "browser",
    metafile: true,
    minify: true,
    ...(mangleProps && { mangleProps, mangleQuoted: true }),
  });
  return { source, dist, resolver, metafile };
}

export async function buildWC(directory: string) {
  await generation(true);
  const { source, dist, resolver, metafile } = await bundleWC(directory, mangled);
  assertBuildSources(metafile, ["badge", "button", "element", "heading", "index", "root-ownership"]
    .map((name) => `src/${name}.ts`).concat("src/recipe-runtime.js"), "WC");
  execFileSync(process.execPath, [join(ui, "node_modules/typescript/bin/tsc"),
    "--strict", "--target", "es2022", "--module", "esnext", "--moduleResolution", "bundler",
    "--declaration", "--emitDeclarationOnly", "--outDir", dist, ...entries.map((name) => `src/${name}.ts`),
  ], { cwd: source, stdio: "inherit" });
  const stylesheet = await buildRendererStyles(dist, recipeClasses, hostRule);
  return { source, stylesheet, builds: [resolver, { workingDirectory: source, metafile }] as const };
}

export async function packWC(directory: string) {
  const { source, builds } = await buildWC(directory);
  const packed = join(directory, "packed");
  const sizes = await packRenderer("wc", source, packed, resolve(ui, ".."), builds);
  console.log(sizes.join("\n"));
  const packageDirectory = join(packed, "package");
  await checkGrowthBoundaries(packageDirectory, join(directory, "size-probe"), "@vllnt/ui-wc");
  return { packageDirectory, tarball: join(packed, "renderer.tgz"), sizes };
}

/** Inspect the production split graph and measure each entry the same way as the size gate. */
export async function measureWC(directory: string) {
  const { source, stylesheet, builds: [, { metafile }] } = await buildWC(directory);
  console.log(stylesheet);
  await measureEntries(source, metafile, entries);
}
