import { execFileSync } from "node:child_process";
import { copyFile, cp, mkdir, readdir, realpath, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

import { build } from "esbuild";

import { buildRendererStyles, bundleBadgeResolver } from "../../build.ts";
import { loadSvelteCompiler, svelteBundlePlugin } from "../../isolation.ts";
import { packRenderer } from "../../pack.ts";
import { recipeClasses } from "../emit.ts";
import { assertBuildSources, checkGrowthBoundaries, entrySize, type SizeProbe } from "../measure.ts";
import { generated, generation } from "./generate.ts";

const ui = resolve(import.meta.dirname, "../../../..");
const packages = resolve(ui, "..");
const entries = ["dist/index.js", "dist/Badge.svelte"];

/** The installed Svelte the package builds and bundles against, by its real path so Svelte's own dependencies resolve beside it. */
export function sveltePeer() {
  return realpath(join(packages, "ui-svelte/node_modules/svelte"));
}

/** What the growth gate pads in a packed Svelte package: a module script appended to the Badge component. */
export function svelteProbe(): SizeProbe {
  return {
    entry: "./dist/Badge.svelte",
    plugins: [svelteBundlePlugin(loadSvelteCompiler(packages))],
    pad: (original, length) => `${original}\n<script module>export const growthProbe = ${JSON.stringify("x".repeat(length))};</script>\n`,
  };
}

/**
 * Assemble the package. Components ship as source for the consumer's Svelte compiler. The runtime and the merge helper are
 * plain modules, so they are built here. Svelte stays external: it is the package's only peer.
 */
export async function bundleSvelte(directory: string) {
  const source = join(directory, "ui-svelte");
  const src = join(source, "src");
  const dist = join(source, "dist");
  await mkdir(dist, { recursive: true });
  await cp(generated, src, { recursive: true });
  await copyFile(join(generated, "../../package.json"), join(source, "package.json"));
  const resolver = await bundleBadgeResolver();
  await writeFile(join(src, "recipe-runtime.js"), resolver.code);
  const { metafile } = await build({
    absWorkingDir: source,
    entryPoints: ["src/recipe-runtime.js", "src/merge-props.ts"],
    outdir: dist,
    format: "esm",
    platform: "browser",
    metafile: true,
    minify: true,
  });
  for (const name of await readdir(src)) {
    if (name.endsWith(".svelte") || name.endsWith(".d.ts") || name === "index.js") await copyFile(join(src, name), join(dist, name));
  }
  return { source, dist, resolver, metafile };
}

export async function buildSvelte(directory: string) {
  await generation(true);
  const { source, dist, resolver, metafile } = await bundleSvelte(directory);
  assertBuildSources(metafile, ["src/merge-props.ts", "src/recipe-runtime.js"], "Svelte");
  execFileSync(process.execPath, [join(ui, "node_modules/typescript/bin/tsc"),
    "--strict", "--target", "es2022", "--module", "esnext", "--moduleResolution", "bundler",
    "--declaration", "--emitDeclarationOnly", "--outDir", dist, "src/merge-props.ts",
  ], { cwd: source, stdio: "inherit" });
  const stylesheet = await buildRendererStyles(dist, recipeClasses);
  return { source, stylesheet, builds: [resolver, { workingDirectory: source, metafile }] as const };
}

export async function packSvelte(directory: string) {
  const { source, builds } = await buildSvelte(directory);
  const packed = join(directory, "packed");
  const sizes = await packRenderer("svelte", source, packed, packages, builds);
  console.log(sizes.join("\n"));
  const packageDirectory = join(packed, "package");
  await checkGrowthBoundaries(packageDirectory, join(directory, "size-probe"), "@vllnt/ui-svelte", "svelte", svelteProbe());
  return { packageDirectory, tarball: join(packed, "renderer.tgz"), sizes };
}

/** Size each entry the way the size gate does, without checking it against its budget. */
export async function measureSvelte(directory: string) {
  const { source, stylesheet } = await buildSvelte(directory);
  console.log(stylesheet);
  const { plugins } = svelteProbe();
  for (const entry of entries) {
    console.log(JSON.stringify({ entry, ...await entrySize(source, entry, "svelte", plugins) }));
  }
}
