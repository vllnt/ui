import { readFileSync } from "node:fs";

import ts from "typescript";

import { importedNames } from "../lib/public-exports";

export const UI_PACKAGE = "@vllnt/ui";
export const UI_CANARY_RANGE = "canary";

// These markers rely on rules absent from the published preset or stylesheet.
// Scan installed sources so composite items inherit a dependency from their files.
const PRESET_GAPS = new Map([
  [
    "^0.4.0",
    [
      "ui-effect-clip",
      "ui-magnetic-button",
      "ui-hit-area",
      "HIT_AREA",
      "data-hit-row",
      "data-input",
      "--target-min",
    ],
  ],
]);
const codePrinter = ts.createPrinter({ removeComments: true });

export function missingUiPresetRules(source: string, range: string): string[] {
  const markers = PRESET_GAPS.get(range);
  if (!markers?.some((marker) => source.includes(marker))) return [];
  const file = ts.createSourceFile("shim.tsx", source, ts.ScriptTarget.Latest);
  const tokens = new Set(codePrinter.printFile(file).match(/[\w-]+/g));
  return markers.filter((marker) => tokens.has(marker));
}

export function publishedExportsPath(version: string): URL {
  return new URL(`./ui-exports/${version}.txt`, import.meta.url);
}

/** A caret range must work with its lowest published version. */
export function publishedVersion(range: string): string {
  const version = /^\^(\d+\.\d+\.\d+)$/.exec(range)?.[1];
  if (!version) throw new Error(`Unsupported ${UI_PACKAGE} range "${range}".`);
  return version;
}

export function readPublishedExports(range: string): Set<string> {
  const version = publishedVersion(range);
  try {
    return new Set(
      readFileSync(publishedExportsPath(version), "utf8").trim().split("\n"),
    );
  } catch (error) {
    throw new Error(
      `Missing ${UI_PACKAGE}@${version} export snapshot. Run ` +
        `registry:snapshot-exports with the extracted npm tarball.`,
      { cause: error },
    );
  }
}

export function missingUiExports(
  source: string,
  exports: ReadonlySet<string>,
): string[] {
  return [...new Set(importedNames(source, UI_PACKAGE))].filter(
    (name) => !exports.has(name),
  );
}
