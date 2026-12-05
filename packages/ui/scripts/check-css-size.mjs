/**
 * Byte budget for the stylesheets every app loads up front.
 *
 * `styles.css` is render-blocking on every page of an app that imports it, so
 * a dependency stylesheet it pulls in with `@import` costs every page, whether
 * or not the page renders the component that needs it (FlowDiagram's
 * @xyflow/react styles cost 18.6 KB raw until they moved to
 * `flow-diagram.css`). This check bundles each stylesheet named in the
 * `stylesheets` list of `size-budget.json` with esbuild, `@import`s inlined and
 * minified, and fails when it exceeds the budget. The `@tailwind` directives
 * stay as written: the app's Tailwind build expands them, so the generated
 * utilities are not counted.
 *
 * Usage: pnpm -F @vllnt/ui size   (no build needed)
 * To change a budget, edit `size-budget.json` and explain why in the PR.
 */

import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { gzipSync } from "node:zlib";

import * as esbuild from "esbuild";

const packageDirectory = resolve(import.meta.dirname, "..");
const { stylesheets } = JSON.parse(
  readFileSync(join(import.meta.dirname, "size-budget.json"), "utf8"),
);

const rows = await Promise.all(
  stylesheets.map(async (stylesheet) => {
    const result = await esbuild.build({
      bundle: true,
      entryPoints: [join(packageDirectory, stylesheet.file)],
      logLevel: "silent",
      minify: true,
      outdir: "out",
      write: false,
    });
    const css = result.outputFiles.find((file) => file.path.endsWith(".css"));
    const bytes = css.contents.length;
    return {
      ...stylesheet,
      bytes,
      gzipBytes: gzipSync(css.contents, { level: 9 }).length,
      ok: bytes <= stylesheet.maxBytes,
    };
  }),
);

console.log(
  "== Stylesheet budgets (scripts/check-css-size.mjs, @imports inlined, minified)",
);
for (const { bytes, file, gzipBytes, maxBytes, ok } of rows) {
  console.log(
    `${file}  ${bytes.toLocaleString("en-US")} B  gzip ${gzipBytes.toLocaleString("en-US")} B  budget ${maxBytes.toLocaleString("en-US")} B  ${ok ? "ok" : "OVER BUDGET"}`,
  );
}

const failures = rows.filter((row) => !row.ok);
if (failures.length > 0) {
  for (const { bytes, file, maxBytes } of failures) {
    console.error(`${file}: ${bytes} B exceeds the ${maxBytes} B budget.`);
  }
  console.error(
    "A dependency stylesheet that only some components need does not belong in styles.css: ship it in its own file, as flow-diagram.css does for FlowDiagram. If the growth is intended, raise the budget in scripts/size-budget.json and say why in the PR.",
  );
  process.exit(1);
}
