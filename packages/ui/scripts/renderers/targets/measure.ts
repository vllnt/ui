import assert from "node:assert/strict";
import { cp, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

import { build, type Metafile } from "esbuild";

import budgets from "../budgets.json" with { type: "json" };
import { checkRendererCssSize, measureRendererEntry } from "../size.ts";

const baselines: Readonly<Record<string, { bytes: number }>> = budgets.js.baselines;

/** A renderer build must read exactly its own sources, and no chunk may repeat one of them. */
export function assertBuildSources(metafile: Metafile, expected: readonly string[], label: string) {
  const sources = Object.keys(metafile.inputs);
  assert.deepEqual([...sources].sort(), [...expected].sort(), `${label} build inputs changed`);
  const outputs = Object.values(metafile.outputs);
  for (const file of sources) {
    assert.ok(outputs.filter(({ inputs }) => (inputs[file]?.bytesInOutput ?? 0) > 0).length <= 1,
      `${label} chunks duplicate ${file}`);
  }
}

/** Bundle one packed entry with only its framework external, and size it the way the size gate does. */
export async function entrySize(directory: string, name: string, peer?: string) {
  const { outputFiles: [output] } = await build({
    absWorkingDir: directory,
    entryPoints: [`dist/${name}.js`],
    bundle: true,
    format: "esm",
    platform: "browser",
    define: { "process.env.NODE_ENV": '"production"' },
    external: peer ? [peer] : [],
    minify: true,
    write: false,
  });
  assert.ok(output, `${name} produced no output`);
  return { bytes: output.contents.byteLength, gzipBytes: gzipSync(output.contents, { level: 9 }).length };
}

export function cssAtGrowth(css: string, growth: number) {
  const padding = budgets.css.baselineBytes + growth - Buffer.byteLength(css);
  assert.ok(padding >= 0, "Current CSS exceeds the probe size");
  return css + " ".repeat(padding);
}

/**
 * Prove the growth gates sit where the budget says: a packed Badge and its CSS pass at the
 * allowed growth over their baseline and fail one byte past it.
 *
 * @param packed - The extracted package directory.
 * @param scratch - A new directory for the padded copy.
 * @param name - The package name, as the baselines label it.
 * @param peer - The framework the entry leaves external.
 */
export async function checkGrowthBoundaries(packed: string, scratch: string, name: string, peer?: string) {
  await cp(packed, scratch, { recursive: true });
  const entry = "./dist/badge.js";
  const label = `${name} ${entry}`;
  const baseline = baselines[label];
  assert.ok(baseline, `${label} has no JS size baseline.`);
  const path = join(scratch, entry);
  const original = await readFile(path, "utf8");
  const css = await readFile(join(scratch, "dist/styles.css"), "utf8");
  const growth = budgets.js.maxGrowthBytes;
  const padding = (length: number) => `${original}\nexport const growthProbe = ${JSON.stringify("x".repeat(length))};\n`;
  await writeFile(path, padding(growth));
  const { bytes } = await entrySize(scratch, "badge", peer);
  const length = baseline.bytes + 2 * growth - bytes;
  await writeFile(path, padding(length));
  assert.equal((await entrySize(scratch, "badge", peer)).bytes, baseline.bytes + growth);
  await measureRendererEntry(scratch, entry, label, peer, []);
  await writeFile(path, padding(length + 1));
  await assert.rejects(measureRendererEntry(scratch, entry, label, peer, []), /JS growth 513 B raw .* exceeds 512 B/);
  const cssGrowth = budgets.css.maxGrowthBytes;
  checkRendererCssSize(cssAtGrowth(css, cssGrowth));
  assert.throws(() => checkRendererCssSize(cssAtGrowth(css, cssGrowth + 1)), /CSS grew by more than 512 B/);
  console.log(`${name} Badge JS and CSS accept ${growth} B of growth and reject ${growth + 1} B.`);
}

/** Print each entry's size and, from the production split graph, the bytes each source file contributes. */
export async function measureEntries(source: string, metafile: Metafile, entries: readonly string[], peer?: string) {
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
    console.log(JSON.stringify({ entry: name, ...await entrySize(source, name, peer), splitBytes: bytes }));
  }
}
