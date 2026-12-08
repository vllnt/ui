import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * Every Playwright component test (`*.visual.tsx`) takes `test` from
 * `playwright/ct.ts`, the one that fails a test when the page throws or logs a
 * console error. Require a direct named import so alternate import forms and
 * helper modules cannot skip the fixture.
 *
 * `expect` and the types stay importable from Playwright. ESLint ignores the
 * `*.visual.tsx` files, so this guard reads them instead.
 */
const SRC = join(__dirname, "..");
const CT_FIXTURE = join(SRC, "../playwright/ct");

function isFixtureImport(file: string, specifier: ts.Expression): boolean {
  return (
    ts.isStringLiteral(specifier) &&
    /^\.\.?\//.test(specifier.text) &&
    specifier.text.endsWith("/playwright/ct") &&
    resolve(dirname(file), specifier.text) === CT_FIXTURE
  );
}

function checkTestImports(
  file: string,
  statement: ts.ImportDeclaration,
): boolean[] {
  const { importClause, moduleSpecifier } = statement;
  if (
    !importClause ||
    importClause.phaseModifier === ts.SyntaxKind.TypeKeyword
  ) {
    return [];
  }

  const { name, namedBindings } = importClause;
  if (name?.text === "test") return [false];
  if (!namedBindings) return [];
  if (ts.isNamespaceImport(namedBindings)) {
    return namedBindings.name.text === "test" ? [false] : [];
  }

  return namedBindings.elements.flatMap((element) => {
    const importedName = (element.propertyName ?? element.name).text;
    if (
      element.isTypeOnly ||
      (importedName !== "test" && element.name.text !== "test")
    ) {
      return [];
    }
    return [importedName === "test" && isFixtureImport(file, moduleSpecifier)];
  });
}

function importsGatedTest(file: string, source: string): boolean {
  const parsed = ts.createSourceFile(file, source, ts.ScriptTarget.Latest);
  const testImports = parsed.statements
    .filter(ts.isImportDeclaration)
    .flatMap((statement) => checkTestImports(file, statement));
  return testImports.length > 0 && testImports.every(Boolean);
}

function listVisualSpecs(path: string): string[] {
  return readdirSync(path, { withFileTypes: true }).flatMap((entry) => {
    const child = join(path, entry.name);
    if (entry.isDirectory()) return listVisualSpecs(child);
    return entry.name.endsWith(".visual.tsx") ? [child] : [];
  });
}

const specs = listVisualSpecs(SRC);
const SAMPLE_SPEC = join(__dirname, "sample.visual.tsx");

describe("importsGatedTest", () => {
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
    [
      "a comment before a raw import",
      'import { /* test fixture */ test } from "@playwright/experimental-ct-react";',
    ],
    ["a nonrelative lookalike", 'import { test } from "playwright/ct";'],
    ["a different relative fixture", 'import { test } from "./playwright/ct";'],
    [
      "an inline type-only fixture import",
      'import { type test } from "../../playwright/ct";',
    ],
    [
      "a type-only import clause",
      'import type { test } from "../../playwright/ct";',
    ],
    [
      "a raw test alongside the gated test",
      'import { test } from "../../playwright/ct"; import { test as raw } from "./helper";',
    ],
  ])("flags %s", (_name, source) => {
    expect(importsGatedTest(SAMPLE_SPEC, source)).toBe(false);
  });

  it.each([
    [
      "expect from Playwright",
      'import { expect } from "@playwright/experimental-ct-react"; import { test } from "../../playwright/ct";',
    ],
    [
      "types from Playwright",
      'import type { Locator, Page } from "playwright/test"; import { test } from "../../playwright/ct";',
    ],
    [
      "an aliased gated test with a comment",
      'import { expectRendered, /* fixtures */ test as base } from "../../playwright/ct";',
    ],
  ])("allows %s", (_name, source) => {
    expect(importsGatedTest(SAMPLE_SPEC, source)).toBe(true);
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
        importsGatedTest(file, readFileSync(file, "utf8")),
        'Import `test` from packages/ui/playwright/ct.ts (a relative path such as "../../../../playwright/ct"), not from Playwright: it fails the test on a page error or a console error. Keep `expect` imported from "@playwright/experimental-ct-react".',
      ).toBe(true);
    },
  );
});
