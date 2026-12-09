import { readFileSync } from "node:fs";
import { basename, dirname } from "node:path";

import ts from "typescript";

import { importedNames } from "../lib/public-exports";
import { REGISTRY_HELPER_DIR } from "./inline-library-helpers";

export const UI_PACKAGE = "@vllnt/ui";
export const UI_CANARY_RANGE = "canary";

// These markers rely on rules absent from the published preset or stylesheet.
// Scan installed sources so composite items inherit a dependency from their files.
const PRESET_GAPS = new Map<string, [marker: string, item?: string][]>([
  [
    "^0.4.0",
    [
      ["ui-effect-clip"],
      ["ui-magnetic-button"],
      ["ui-hit-area"],
      ["HIT_AREA"],
      ["data-hit-row"],
      ["data-input"],
      ["--target-min"],
      // The CheckboxGroup shim imports Checkbox from the installed package.
      ["ui-hit-area-choice", "checkbox-group"],
    ],
  ],
]);
const codePrinter = ts.createPrinter({ removeComments: true });

export function missingUiPresetRules(source: string, range: string): string[] {
  const gaps = PRESET_GAPS.get(range);
  if (!gaps?.some(([marker]) => source.includes(marker))) return [];
  const file = ts.createSourceFile("shim.tsx", source, ts.ScriptTarget.Latest);
  const statements = file.statements.filter(
    (node) => !ts.isImportDeclaration(node),
  );
  const code = codePrinter.printFile(
    ts.factory.updateSourceFile(file, statements),
  );
  // A local assignment can supply a fixed size even if the package never sets it.
  const tokens = new Set(
    code.replace(/--target-min(?=["']?\s*:)/g, "").match(/[\w-]+/g),
  );
  return gaps.flatMap(([marker]) => (tokens.has(marker) ? [marker] : []));
}

export function missingItemUiPresetRules(
  sources: ReadonlyMap<string, string>,
  range: string,
  itemName: string,
): string[] {
  const gaps = PRESET_GAPS.get(range);
  if (!gaps) return [];
  const files = new Map<string, string>();
  const helpers = new Set<string>();
  const missing = new Set(
    gaps.flatMap(([marker, item]) => (item === itemName ? [marker] : [])),
  );
  let helpersUsePresetRules = false;

  for (const [path, source] of sources) {
    // shadcn installs component and helper files side by side.
    const name = `/${basename(path)}`;
    files.set(name, source);
    const rules = missingUiPresetRules(source, range);
    if (dirname(path) === REGISTRY_HELPER_DIR) {
      helpers.add(name);
      helpersUsePresetRules ||= rules.length > 0;
    } else {
      for (const rule of rules) missing.add(rule);
    }
  }
  if (!helpersUsePresetRules) return [...missing];

  // Follow the symbols the component uses through aliases and local helpers.
  // The virtual program only contains this item's copied files.
  const options = { noLib: true, noResolve: true };
  const program = ts.createProgram([...files.keys()], options, {
    ...ts.createCompilerHost(options),
    getCurrentDirectory: () => "/",
    getSourceFile(name, target) {
      const source = files.get(name);
      return source === undefined
        ? undefined
        : ts.createSourceFile(name, source, target, true);
    },
    fileExists: (name) => files.has(name),
    readFile: (name) => files.get(name),
  });
  const checker = program.getTypeChecker();
  const visited = new Set<ts.Declaration>();
  function visit(node: ts.Node) {
    if (ts.isImportDeclaration(node)) return;
    if (ts.isIdentifier(node)) {
      let symbol = checker.getSymbolAtLocation(node);
      if (symbol && (symbol.flags & ts.SymbolFlags.Alias)) {
        symbol = checker.getAliasedSymbol(symbol);
      }
      const declaration = symbol?.valueDeclaration;
      if (
        declaration &&
        helpers.has(declaration.getSourceFile().fileName) &&
        !visited.has(declaration)
      ) {
        visited.add(declaration);
        for (const rule of missingUiPresetRules(declaration.getText(), range)) {
          missing.add(rule);
        }
        ts.forEachChild(declaration, visit);
      }
    }
    ts.forEachChild(node, visit);
  }
  for (const file of program.getSourceFiles()) {
    if (!helpers.has(file.fileName)) visit(file);
  }
  return [...missing];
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
