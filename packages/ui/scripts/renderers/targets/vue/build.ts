import { execFileSync } from "node:child_process";
import { copyFile, cp, mkdir, realpath, symlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

import { build } from "esbuild";

import { buildRendererStyles, bundleBadgeResolver } from "../../build.ts";
import { packRenderer } from "../../pack.ts";
import { recipeClasses } from "../emit.ts";
import { assertBuildSources, checkGrowthBoundaries, measureEntries } from "../measure.ts";
import { generated, generation } from "./generate.ts";

const ui = resolve(import.meta.dirname, "../../../..");
const entries = ["index", "badge", "button", "heading"];

/** The flags a browser bundle of Vue is built with, so the parity adapter and its local test bundle the same Vue. */
export const browserDefine = {
  "process.env.NODE_ENV": '"production"',
  __VUE_OPTIONS_API__: "false",
  __VUE_PROD_DEVTOOLS__: "false",
  __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: "false",
};

/** The installed Vue the package builds and type-checks against, by its real path so Vue's own dependencies resolve beside it. */
export function vuePeer() {
  return realpath(join(ui, "../ui-vue/node_modules/vue"));
}

/** Bundle the generated sources. Vue stays external: it is the package's only peer. */
export async function bundleVue(directory: string) {
  const source = join(directory, "ui-vue");
  const src = join(source, "src");
  const dist = join(source, "dist");
  await mkdir(join(source, "node_modules"), { recursive: true });
  await symlink(await vuePeer(), join(source, "node_modules/vue"), "dir");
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
    external: ["vue"],
    metafile: true,
    minify: true,
  });
  return { source, dist, resolver, metafile };
}

export async function buildVue(directory: string) {
  await generation(true);
  const { source, dist, resolver, metafile } = await bundleVue(directory);
  assertBuildSources(metafile, ["badge", "button", "heading", "index", "slot"]
    .map((name) => `src/${name}.ts`).concat("src/recipe-runtime.js"), "Vue");
  execFileSync(process.execPath, [join(ui, "node_modules/typescript/bin/tsc"),
    "--strict", "--target", "es2022", "--module", "esnext", "--moduleResolution", "bundler",
    "--declaration", "--emitDeclarationOnly", "--outDir", dist, ...entries.map((name) => `src/${name}.ts`),
  ], { cwd: source, stdio: "inherit" });
  const stylesheet = await buildRendererStyles(dist, recipeClasses);
  return { source, stylesheet, builds: [resolver, { workingDirectory: source, metafile }] as const };
}

export async function packVue(directory: string) {
  const { source, builds } = await buildVue(directory);
  const packed = join(directory, "packed");
  const sizes = await packRenderer("vue", source, packed, resolve(ui, ".."), builds);
  console.log(sizes.join("\n"));
  const packageDirectory = join(packed, "package");
  await checkGrowthBoundaries(packageDirectory, join(directory, "size-probe"), "@vllnt/ui-vue", "vue");
  return { packageDirectory, tarball: join(packed, "renderer.tgz"), sizes };
}

/** Inspect the production split graph and measure each entry the same way as the size gate. */
export async function measureVue(directory: string) {
  const { source, stylesheet, builds: [, { metafile }] } = await buildVue(directory);
  console.log(stylesheet);
  await measureEntries(source, metafile, entries, "vue");
}
