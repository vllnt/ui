import { readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { gzipSync } from "node:zlib";

import autoprefixer from "autoprefixer";
import { transform } from "esbuild";
import postcss from "postcss";
import tailwindcss, { type Config } from "tailwindcss";

import preset from "../../src/tailwind-preset.ts";
import budgets from "./budgets.json" with { type: "json" };

const uiDirectory = resolve(import.meta.dirname, "../..");
const stylesPath = join(uiDirectory, "styles.css");

/** Compile the web base, tokens and utilities for a supplied content configuration. */
export async function compileStyles(config: Config, sourcePath = stylesPath) {
  const source = await readFile(sourcePath, "utf8");
  const { css } = await postcss([tailwindcss(config), autoprefixer()]).process(
    source,
    { from: sourcePath },
  );
  const { code } = await transform(css, { loader: "css", minify: true });
  return code;
}

/** Emit standalone CSS using only the enrolled renderer sources and generated markup. */
export async function writeRendererStyles(
  outputDirectory: string,
  sources: readonly string[],
  markup: string,
) {
  const css = await compileStyles({
    content: [
      ...sources.map((path) => join(uiDirectory, path)),
      { extension: "html", raw: markup },
    ],
    presets: [{ ...preset, content: [] }],
    safelist: ["dark"],
  });
  const bytes = Buffer.byteLength(css);
  const gzipBytes = gzipSync(css, { level: 9 }).length;
  const {
    maxBytes,
    maxGzipBytes,
    baselineBytes,
    baselineGzipBytes,
    maxGrowthBytes,
  } = budgets.css;
  const report = `Renderer styles.css: ${bytes} B raw / ${gzipBytes} B gzip (caps ${maxBytes} B / ${maxGzipBytes} B)`;
  if (bytes > maxBytes || gzipBytes > maxGzipBytes) {
    throw new Error(`${report}. CSS exceeds its budget.`);
  }
  if (
    bytes - baselineBytes > maxGrowthBytes ||
    gzipBytes - baselineGzipBytes > maxGrowthBytes
  ) {
    throw new Error(
      `${report}. CSS grew by more than ${maxGrowthBytes} B from its baseline.`,
    );
  }

  await writeFile(join(outputDirectory, "styles.css"), css);
  return report;
}
