import { existsSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";

import {
  findDefinitionFiles,
  GENERATED_MARK,
  generateFromDefinition,
} from "../../scripts/lib/definition-generator";

/**
 * The repository holds the generated files. This test regenerates every one from its
 * definition, in memory, and fails on any difference, so a hand edit, or a definition change
 * without a regeneration, fails CI (`test:once`). Fix: `pnpm -F @vllnt/ui definitions:generate`.
 */
const PACKAGE = join(__dirname, "../..");
const definitionFiles = findDefinitionFiles(__dirname);

async function staleFiles(file: string): Promise<string[]> {
  const files = await generateFromDefinition(file);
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
    expect(definitionFiles.map((file) => relative(PACKAGE, file))).toContain(
      "src/components/atoms/badge/badge.definition.ts",
    );
  });

  it.each(definitionFiles.map((file) => [relative(PACKAGE, file), file]))(
    "%s: the generated files match the definition",
    async (_name, file) => {
      expect(
        await staleFiles(file),
        "Do not edit generated files by hand: change the definition, then run pnpm -F @vllnt/ui definitions:generate",
      ).toEqual([]);
    },
  );
});
