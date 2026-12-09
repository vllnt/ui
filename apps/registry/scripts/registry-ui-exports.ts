import { readFileSync } from "node:fs";

import { importedNames } from "../lib/public-exports";

export const UI_PACKAGE = "@vllnt/ui";
export const UI_CANARY_RANGE = "canary";

// These class markers rely on rules absent from the published preset. Scan
// installed sources so composite items inherit a dependency from their files.
const PRESET_GAPS = new Map<string, [marker: string, item?: string][]>([
  [
    "^0.4.0",
    [
      ["ui-effect-clip"],
      ["ui-magnetic-button"],
      ["ui-hit-area"],
      ["HIT_AREA"],
      // The CheckboxGroup shim imports Checkbox from the installed package.
      ["ui-hit-area-choice", "checkbox-group"],
    ],
  ],
]);

export function missingUiPresetRules(
  source: string,
  range: string,
  item: string,
): string[] {
  const gaps = PRESET_GAPS.get(range);
  if (!gaps) return [];
  const tokens = new Set(source.match(/[\w-]+/g));
  return gaps.flatMap(([marker, dependentItem]) =>
    tokens.has(marker) || dependentItem === item ? [marker] : [],
  );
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
