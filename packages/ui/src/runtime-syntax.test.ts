import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";

import { stripNonCode } from "../scripts/check-use-client";

const NOT_RUNTIME =
  /\.(?:stories|test|test-d|visual|visual\.fixture)\.[jt]sx?$|\.d\.ts$/;

const SKIPPED_DIRECTORIES = new Set(["__tests__"]);

/**
 * Array methods that came with ES2023. tsup builds for `es2020` and leaves
 * them as written, so they throw in Safari before 16 and Chrome before 110.
 */
const ES2023_ARRAY_METHOD = /\.(?:toReversed|toSorted|toSpliced|with)\s*\(/;

function runtimeFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      return SKIPPED_DIRECTORIES.has(entry.name) ? [] : runtimeFiles(path);
    }
    return /\.[jt]sx?$/.test(entry.name) && !NOT_RUNTIME.test(entry.name)
      ? [path]
      : [];
  });
}

describe("runtime source", () => {
  it.each([
    "items.toReversed()",
    "items.toSorted(compare)",
    "items.toSpliced(1, 1)",
    "items.with(0, value)",
    "items\n  .toReversed ()",
  ])("sees the ES2023 method in %j", (code) => {
    expect(ES2023_ARRAY_METHOD.test(code)).toBe(true);
  });

  it("uses no array method newer than the es2020 build target", () => {
    const source = import.meta.dirname;
    const offenders = runtimeFiles(source).filter((file) =>
      ES2023_ARRAY_METHOD.test(stripNonCode(readFileSync(file, "utf8"))),
    );
    expect(offenders.map((file) => relative(source, file))).toEqual([]);
  });
});
