/**
 * Bundle-size budgets for `@vllnt/ui-3d`: one row per entry (`src/<name>.ts`),
 * built the way a consumer's bundler ships it (minified, peers external) and
 * measured in bytes and in gzip level 9 bytes. To change a budget, edit
 * `scripts/size-budget.json` and give the reason in the pull request.
 *
 * Run from the package: `node scripts/check-size.mjs`.
 */
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { gzipSync } from "node:zlib";

import { build } from "tsup";

const packageDirectory = resolve(import.meta.dirname, "..");
process.chdir(packageDirectory);

const { entries } = JSON.parse(
  await readFile(join(packageDirectory, "scripts/size-budget.json"), "utf8"),
);
const output = await mkdtemp(join(tmpdir(), "vllnt-ui-3d-size-"));
try {
  await build({
    config: false,
    dts: false,
    entry: Object.fromEntries(entries.map(({ name }) => [name, `src/${name}.ts`])),
    format: ["esm"],
    minify: true,
    outDir: output,
    silent: true,
    splitting: false,
    target: "es2020",
    tsconfig: "tsconfig.build.json",
  });

  const rows = await Promise.all(
    entries.map(async (budget) => {
      const code = await readFile(join(output, `${budget.name}.js`));
      return { ...budget, bytes: code.length, gzipBytes: gzipSync(code, { level: 9 }).length };
    }),
  );
  rows.forEach(({ bytes, gzipBytes, maxBytes, maxGzipBytes, name }) => {
    console.log(`${name}: ${bytes} B of ${maxBytes} B, ${gzipBytes} B gzip of ${maxGzipBytes} B`);
  });
  const failures = rows.filter(
    ({ bytes, gzipBytes, maxBytes, maxGzipBytes }) => bytes > maxBytes || gzipBytes > maxGzipBytes,
  );
  if (failures.length > 0) {
    throw new Error(
      `Over budget: ${failures.map(({ name }) => name).join(", ")}. Cut code, or raise scripts/size-budget.json and say why in the pull request.`,
    );
  }
} finally {
  await rm(output, { force: true, recursive: true });
}
