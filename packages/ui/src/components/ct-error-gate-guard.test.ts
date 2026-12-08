import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * Every Playwright component test (`*.visual.tsx`) takes `test` from
 * `playwright/ct.ts`, the one that fails a test when the page throws or logs a
 * console error. Importing `test` from Playwright itself skips that gate, so a
 * component that renders blank or breaks a resource load still passes.
 *
 * `expect` and the types stay importable from Playwright. ESLint ignores the
 * `*.visual.tsx` files, so this guard reads them instead.
 */
const SRC = join(__dirname, "..");

const PLAYWRIGHT_MODULES = new Set([
  "@playwright/experimental-ct-react",
  "@playwright/test",
  "playwright/test",
]);

const NAMED_IMPORT =
  /import\s+(?:type\s+)?\{([^}]*)\}\s*from\s*["']([^"']+)["']/g;

/** The lines of `source` that import `test` from a Playwright module. */
function findUngatedTestImports(source: string): string[] {
  return [...source.matchAll(NAMED_IMPORT)].flatMap(
    ([statement, names, module]) =>
      PLAYWRIGHT_MODULES.has(module) &&
      names
        .split(",")
        .some((name) => name.trim().split(/\s+as\s+/)[0] === "test")
        ? [statement.replaceAll(/\s+/g, " ")]
        : [],
  );
}

function listVisualSpecs(path: string): string[] {
  return readdirSync(path, { withFileTypes: true }).flatMap((entry) => {
    const child = join(path, entry.name);
    if (entry.isDirectory()) return listVisualSpecs(child);
    return entry.name.endsWith(".visual.tsx") ? [child] : [];
  });
}

const specs = listVisualSpecs(SRC);

describe("findUngatedTestImports", () => {
  it.each([
    [
      "test",
      'import { expect, test } from "@playwright/experimental-ct-react";',
    ],
    [
      "test as base",
      'import { expect, test as base } from "@playwright/experimental-ct-react";',
    ],
    [
      "test over several lines",
      'import {\n  expect,\n  test,\n} from "@playwright/experimental-ct-react";',
    ],
    ["test from playwright/test", 'import { test } from "playwright/test";'],
    ["test from @playwright/test", "import { test } from '@playwright/test';"],
  ])("flags %s", (_name, source) => {
    expect(findUngatedTestImports(source)).toHaveLength(1);
  });

  it.each([
    [
      "expect only",
      'import { expect } from "@playwright/experimental-ct-react";',
    ],
    ["types only", 'import type { Locator, Page } from "playwright/test";'],
    [
      "the gated test",
      'import { expectRendered, test } from "../../playwright/ct";',
    ],
    [
      "a name that only contains test",
      'import { expect, testInfo } from "@playwright/experimental-ct-react";',
    ],
  ])("allows %s", (_name, source) => {
    expect(findUngatedTestImports(source)).toEqual([]);
  });
});

describe("component tests fail on a page error", () => {
  it("reads every component test", () => {
    expect(specs.length).toBeGreaterThan(200);
  });

  it.each(specs.map((file) => [relative(SRC, file), file]))(
    "%s takes test from playwright/ct",
    (_name, file) => {
      expect(
        findUngatedTestImports(readFileSync(file, "utf8")),
        'Import `test` from packages/ui/playwright/ct.ts (a relative path such as "../../../../playwright/ct"), not from Playwright: it fails the test on a page error or a console error. Keep `expect` imported from "@playwright/experimental-ct-react".',
      ).toEqual([]);
    },
  );
});
