import { copyFile, mkdir, realpath } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { build, type Metafile } from "esbuild";

import { definition } from "../../src/components/atoms/badge/badge.definition.ts";
import { resolveBadgeStyles } from "./resolve-badge.ts";
import { writeRendererStyles } from "./styles.ts";

const uiDirectory = resolve(import.meta.dirname, "../..");
const recipe = "src/components/atoms/badge/badge.recipe.ts";
const resolver = "scripts/renderers/resolve-badge.ts";
const statusDot = "src/lib/status-dot.ts";

const badgeInputs = new Set([
  ...[
    recipe,
    resolver,
    statusDot,
    "src/lib/cx.ts",
    "src/lib/variants.ts",
    "src/lib/utils.ts",
    "src/lib/tailwind-merge-config.ts",
  ].map((path) => resolve(uiDirectory, path)),
  fileURLToPath(import.meta.resolve("tailwind-merge")),
]);

export interface RendererBuild {
  workingDirectory: string;
  metafile: Metafile;
}

/** Check the build that produced the shipped JS, before rebundling it for size. */
export async function assertRendererBuildInputs(
  { workingDirectory, metafile }: RendererBuild,
  source: string,
  peerDirectory?: string,
) {
  const approvedRoots = [join(await realpath(source), "src")];
  if (peerDirectory) approvedRoots.push(peerDirectory);
  const forbidden = [];
  for (const input of Object.keys(metafile.inputs)) {
    const path = await realpath(resolve(workingDirectory, input));
    if (
      badgeInputs.has(path) ||
      path === join(uiDirectory, "styles.css") ||
      approvedRoots.some((root) =>
        path.startsWith(root + sep) &&
        !relative(root, path).split(sep).includes("node_modules"),
      )
    ) {
      continue;
    }
    forbidden.push(input);
  }
  if (forbidden.length) {
    throw new Error(`Forbidden renderer build inputs: ${forbidden.join(", ")}`);
  }
}

/** Check all visited modules, including ones removed by tree shaking. */
export function assertBadgeInputs({ inputs, outputs }: Metafile) {
  const forbidden = Object.keys(inputs).filter(
    (path) => !badgeInputs.has(resolve(uiDirectory, path)),
  );
  const external = Object.values(outputs).flatMap((output) =>
    output.imports.map(({ path }) => path),
  );
  if (forbidden.length || external.length) {
    throw new Error(
      `Forbidden Badge resolver build inputs: ${[...forbidden, ...external].join(", ")}`,
    );
  }
}

/** Bundle the shared resolver for reuse by web emitters. */
export async function bundleBadgeResolver() {
  const result = await build({
    absWorkingDir: uiDirectory,
    bundle: true,
    entryPoints: [resolver],
    format: "esm",
    metafile: true,
    platform: "browser",
    write: false,
  });
  assertBadgeInputs(result.metafile);
  const [output] = result.outputFiles;
  if (!output) throw new Error("Badge resolver build produced no output.");
  return {
    code: output.text,
    workingDirectory: uiDirectory,
    metafile: result.metafile,
  };
}

/** Build the one stylesheet shared by the web renderers, with its notices. */
export async function buildRendererStyles(outputDirectory: string) {
  const { root, leading } = definition.webRender;
  const { rootClass, dotClass } = resolveBadgeStyles({ dot: true });
  const leadingAttrs = Object.entries(leading.attrs)
    .map(([name, value]) => `${name}="${value}"`)
    .join(" ");
  const dot =
    `<${leading.tag} class="` +
    dotClass +
    `" ${leadingAttrs}></${leading.tag}>`;
  const markup = `<${root} class="` + rootClass + `">${dot}</${root}>`;
  const tailwindDirectory = dirname(
    fileURLToPath(import.meta.resolve("tailwindcss/package.json")),
  );

  await mkdir(outputDirectory, { recursive: true });
  const size = await writeRendererStyles(
    outputDirectory,
    [recipe, statusDot],
    markup,
  );
  await Promise.all([
    copyFile(
      join(uiDirectory, "../../LICENSE"),
      join(outputDirectory, "LICENSE"),
    ),
    copyFile(
      join(uiDirectory, "THIRD_PARTY_NOTICES.md"),
      join(outputDirectory, "THIRD_PARTY_NOTICES.md"),
    ),
    copyFile(
      join(tailwindDirectory, "LICENSE"),
      join(outputDirectory, "TAILWIND_LICENSE"),
    ),
  ]);
  return size;
}
