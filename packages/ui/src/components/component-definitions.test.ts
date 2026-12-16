import { existsSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";

import {
  generateFromDefinition,
  loadDefinitions,
} from "../../scripts/lib/definition-generator";
import { GENERATED_MARK } from "../../scripts/lib/generated-mark";

/**
 * The repository holds the generated files. This test regenerates every one from its
 * definition, in memory, and fails on any difference, so a hand edit, or a definition change
 * without a regeneration, fails CI (`test:once`). Fix: `pnpm -F @vllnt/ui definitions:generate`.
 */
const PACKAGE = join(__dirname, "../..");
const definitions = await loadDefinitions(__dirname);

function staleFiles(definition: (typeof definitions)[number]): string[] {
  const files = generateFromDefinition(definition);
  return files.flatMap(({ content, path }) => {
    // A checkout with CRLF line endings (Windows autocrlf) still matches: compare without \r.
    const current = existsSync(path)
      ? readFileSync(path, "utf8").replaceAll("\r", "")
      : "";
    const name = relative(PACKAGE, path);
    if (!current.split("\n")[0]?.includes(GENERATED_MARK)) {
      return [`${name}: no generated header`];
    }
    return current === content ? [] : [`${name}: differs from its definition`];
  });
}

describe("component definitions", () => {
  it("finds the definitions", () => {
    expect(definitions.map(({ file }) => relative(PACKAGE, file))).toContain(
      "src/components/atoms/badge/badge.definition.ts",
    );
  });

  it.each(definitions)(
    "$id: the generated files match the definition",
    (definition) => {
      expect(
        staleFiles(definition),
        "Do not edit generated files by hand: change the definition, then run pnpm -F @vllnt/ui definitions:generate",
      ).toEqual([]);
    },
  );
});
