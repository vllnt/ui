import { readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

import autoprefixer from "autoprefixer";
import { transform } from "esbuild";
import postcss from "postcss";
import tailwindcss, { type Config } from "tailwindcss";

import preset from "../../src/tailwind-preset.ts";
import { checkRendererCssSize } from "./size.ts";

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
  suffix = "",
) {
  const css = await compileStyles({
    content: [
      ...sources.map((path) => join(uiDirectory, path)),
      { extension: "html", raw: markup },
    ],
    presets: [{ ...preset, content: [] }],
    safelist: ["dark"],
  });
  const stylesheet = suffix ? css.trimEnd() + suffix + "\n" : css;
  const report = checkRendererCssSize(stylesheet);
  await writeFile(join(outputDirectory, "styles.css"), stylesheet);
  return report;
}
