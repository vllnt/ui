import { relative, resolve } from "node:path";
import { gzipSync } from "node:zlib";

import { build, type Plugin } from "esbuild";

import budgets from "./budgets.json" with { type: "json" };
import { stylesheetImports } from "./css-imports.mjs";

type Size = ReturnType<typeof measure>;
type Caps = { maxBytes: number; maxGzipBytes: number };
const jsBaselines: Readonly<Record<string, Size>> = budgets.js.baselines;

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
  budget: Caps,
) {
  const { bytes, gzipBytes } = measure(input);
  const { maxBytes, maxGzipBytes } = budget;
  const report = `${label}: ${bytes} B raw / ${gzipBytes} B gzip (caps ${maxBytes} B / ${maxGzipBytes} B)`;
  if (bytes > maxBytes || gzipBytes > maxGzipBytes) {
    throw new Error(`${report}. Exceeds its budget.`);
  }
  return { bytes, gzipBytes, report };
}

export function assertStandaloneStyles(css: string, label: string) {
  const [specifier] = stylesheetImports(css, label);
  if (specifier !== undefined) {
    throw new Error(
      `${label}: forbidden CSS import ${JSON.stringify(specifier)}. Ship complete standalone CSS.`,
    );
  }
}

export function checkRendererCssSize(css: string, label = "Renderer styles.css") {
  assertStandaloneStyles(css, label);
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
  const size = checkSize(label, output.contents, budgets.js);
  const baseline = jsBaselines[label];
  if (!baseline) throw new Error(`${label} has no JS size baseline.`);
  const rawGrowth = size.bytes - baseline.bytes;
  const gzipGrowth = size.gzipBytes - baseline.gzipBytes;
  if (Math.max(rawGrowth, gzipGrowth) > budgets.js.maxGrowthBytes) {
    throw new Error(`${size.report}. JS growth ${rawGrowth} B raw / ${gzipGrowth} B gzip exceeds ${budgets.js.maxGrowthBytes} B.`);
  }
  return size.report;
}
