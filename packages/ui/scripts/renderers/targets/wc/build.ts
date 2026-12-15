import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFile, cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { gzipSync } from "node:zlib";

import { build, transform } from "esbuild";

import budgets from "../../budgets.json" with { type: "json" };
import { buildRendererStyles, bundleBadgeResolver } from "../../build.ts";
import { packRenderer } from "../../pack.ts";
import { checkRendererCssSize, measureRendererEntry } from "../../size.ts";
import { models } from "../emit.ts";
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
  const sources = new Set(Object.keys(metafile.inputs));
  assert.deepEqual([...sources].sort(), ["badge", "button", "element", "heading", "index", "root-ownership"]
    .map((name) => `src/${name}.ts`).concat("src/recipe-runtime.js").sort());
  const compiled = Object.values(metafile.outputs);
  for (const file of sources) {
    assert.ok(compiled.filter(({ inputs }) => (inputs[file]?.bytesInOutput ?? 0) > 0).length <= 1,
      `WC chunks duplicate ${file}`);
  }
  execFileSync(process.execPath, [join(ui, "node_modules/typescript/bin/tsc"),
    "--strict", "--target", "es2022", "--module", "esnext", "--moduleResolution", "bundler",
    "--declaration", "--emitDeclarationOnly", "--outDir", dist, ...entries.map((name) => `src/${name}.ts`),
  ], { cwd: source, stdio: "inherit" });
  const classes = models.filter(({ id }) => id !== "badge").flatMap(({ recipe }) =>
    [recipe.base, ...Object.values(recipe.variants).flatMap(Object.values)]).join(" ");
  const stylesheet = await buildRendererStyles(dist, classes, hostRule);
  return { source, stylesheet, builds: [resolver, { workingDirectory: source, metafile }] as const };
}

export async function packWC(directory: string) {
  const { source, builds } = await buildWC(directory);
  const packed = join(directory, "packed");
  const sizes = await packRenderer("wc", source, packed, resolve(ui, ".."), builds);
  console.log(sizes.join("\n"));
  const packageDirectory = join(packed, "package");
  await checkGrowthBoundaries(packageDirectory, join(directory, "size-probe"));
  return { packageDirectory, tarball: join(packed, "renderer.tgz"), sizes };
}

async function entrySize(directory: string, name: string) {
  const { outputFiles } = await build({
    absWorkingDir: directory,
    entryPoints: [`dist/${name}.js`],
    bundle: true,
    format: "esm",
    platform: "browser",
    define: { "process.env.NODE_ENV": '"production"' },
    minify: true,
    write: false,
  });
  const output = outputFiles[0]!.contents;
  return { bytes: output.byteLength, gzipBytes: gzipSync(output, { level: 9 }).length };
}

export function cssAtGrowth(css: string, growth: number) {
  const padding = budgets.css.baselineBytes + growth - Buffer.byteLength(css);
  assert.ok(padding >= 0, "Current CSS exceeds the probe size");
  return css + " ".repeat(padding);
}

async function checkGrowthBoundaries(packed: string, scratch: string) {
  await cp(packed, scratch, { recursive: true });
  const entry = "./dist/badge.js";
  const label = `@vllnt/ui-wc ${entry}` as const;
  const path = join(scratch, entry);
  const original = await readFile(path, "utf8");
  const css = await readFile(join(scratch, "dist/styles.css"), "utf8");
  const growth = budgets.js.maxGrowthBytes;
  const padding = (length: number) => `${original}\nexport const growthProbe = ${JSON.stringify("x".repeat(length))};\n`;
  await writeFile(path, padding(growth));
  const { bytes } = await entrySize(scratch, "badge");
  const length = budgets.js.baselines[label].bytes + 2 * growth - bytes;
  await writeFile(path, padding(length));
  assert.equal((await entrySize(scratch, "badge")).bytes, budgets.js.baselines[label].bytes + growth);
  await measureRendererEntry(scratch, entry, label, undefined, []);
  await writeFile(path, padding(length + 1));
  await assert.rejects(measureRendererEntry(scratch, entry, label, undefined, []), /JS growth 513 B raw .* exceeds 512 B/);
  const cssGrowth = budgets.css.maxGrowthBytes;
  checkRendererCssSize(cssAtGrowth(css, cssGrowth));
  assert.throws(() => checkRendererCssSize(cssAtGrowth(css, cssGrowth + 1)), /CSS grew by more than 512 B/);
  console.log("WC Badge JS and CSS accept 512 B of growth and reject 513 B.");
}

/** Inspect the production split graph and measure each entry the same way as the size gate. */
export async function measureWC(directory: string) {
  const { source, stylesheet, builds: [, { metafile }] } = await buildWC(directory);
  console.log(stylesheet);
  for (const name of entries) {
    const seen = new Set<string>();
    const bytes: Record<string, number> = {};
    function collect(path: string) {
      if (seen.has(path)) return;
      seen.add(path);
      const chunk = metafile.outputs[path];
      assert.ok(chunk, path);
      for (const { path: dependency } of chunk.imports) collect(dependency);
      for (const [file, { bytesInOutput }] of Object.entries(chunk.inputs)) {
        bytes[file] = (bytes[file] ?? 0) + bytesInOutput;
      }
    }
    collect(`dist/${name}.js`);
    console.log(JSON.stringify({ entry: name, ...await entrySize(source, name), splitBytes: bytes }));
  }
}
