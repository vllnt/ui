import { readFile } from "node:fs/promises";
import { relative, resolve } from "node:path";
import { gzipSync } from "node:zlib";

import { build, type Plugin } from "esbuild";
import postcss from "postcss";

import budgets from "./budgets.json" with { type: "json" };

function measure(input: string | Uint8Array) {
  return {
    bytes:
      typeof input === "string" ? Buffer.byteLength(input) : input.byteLength,
    gzipBytes: gzipSync(input, { level: 9 }).length,
  };
}

function checkSize(
  label: string,
  input: string | Uint8Array,
  budget: typeof budgets.js,
) {
  const { bytes, gzipBytes } = measure(input);
  const { maxBytes, maxGzipBytes } = budget;
  const report = `${label}: ${bytes} B raw / ${gzipBytes} B gzip (caps ${maxBytes} B / ${maxGzipBytes} B)`;
  if (bytes > maxBytes || gzipBytes > maxGzipBytes) {
    throw new Error(`${report}. Exceeds its budget.`);
  }
  return { bytes, gzipBytes, report };
}

export function checkRendererCssSize(
  css: string,
  label = "Renderer styles.css",
) {
  postcss.parse(css).walkAtRules("import", ({ params }) => {
    throw new Error(
      `${label} must contain its complete CSS. Found @import ${params}.`,
    );
  });
  const size = checkSize(label, css, budgets.css);
  const { baselineBytes, baselineGzipBytes, maxGrowthBytes } = budgets.css;
  if (
    size.bytes - baselineBytes > maxGrowthBytes ||
    size.gzipBytes - baselineGzipBytes > maxGrowthBytes
  ) {
    throw new Error(
      `${size.report}. CSS grew by more than ${maxGrowthBytes} B from its baseline.`,
    );
  }
  return size.report;
}

/** Bundle a packed entry with only its framework external, including lazy local imports. */
export async function measureRendererEntry(
  directory: string,
  entry: string,
  label: string,
  peer: string | undefined,
  plugins: Plugin[],
) {
  const result = await build({
    absWorkingDir: directory,
    entryPoints: [entry],
    bundle: true,
    format: "esm",
    platform: "browser",
    minify: true,
    define: { "process.env.NODE_ENV": '"production"' },
    external: peer ? [peer] : [],
    metafile: true,
    write: false,
    plugins,
  });
  const foreignInputs = Object.keys(result.metafile.inputs).filter((file) =>
    relative(directory, resolve(directory, file)).startsWith(".."),
  );
  if (foreignInputs.length) {
    throw new Error(
      `${label} bundles inputs outside its tarball: ${foreignInputs.join(", ")}`,
    );
  }
  const [output] = result.outputFiles;
  if (!output || result.outputFiles.length !== 1 || !output.contents.length) {
    throw new Error(
      `${label} must produce a nonempty browser JavaScript bundle.`,
    );
  }
  return checkSize(label, output.contents, budgets.js).report;
}

export async function measurePackedStyles(
  directory: string,
  entry: string,
  name: string,
) {
  return checkRendererCssSize(
    await readFile(resolve(directory, entry), "utf8"),
    `${name} ${entry}`,
  );
}
