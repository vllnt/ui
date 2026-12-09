import { readFileSync } from "node:fs";
import { basename, dirname } from "node:path";
import { fileURLToPath } from "node:url";

import ts from "typescript";

import { importedNames } from "../lib/public-exports";
import { REGISTRY_HELPER_DIR } from "./inline-library-helpers";

export const UI_PACKAGE = "@vllnt/ui";
export const UI_CANARY_RANGE = "canary";

const SITE_SHELL_PARTS = new Set([
  "site-footer",
  "site-header",
  "site-header-static",
  "skip-link",
  "theme-bar",
]);

/** Keep separately installed shell parts on the channel their siblings need. */
export function alignSiteShellUiChannel(
  items: readonly { name: string; dependencies?: string[] }[],
  stableRange: string,
): string[] {
  const canary = `${UI_PACKAGE}@${UI_CANARY_RANGE}`;
  const stable = `${UI_PACKAGE}@${stableRange}`;
  const family = items.filter(({ name }) => SITE_SHELL_PARTS.has(name));
  // The shadcn CLI can replace a package pin when it installs the next item.
  if (!family.some(({ dependencies }) => dependencies?.includes(canary))) {
    return [];
  }
  const promoted: string[] = [];
  for (const item of family) {
    const index = item.dependencies?.indexOf(stable) ?? -1;
    if (item.dependencies && index !== -1) {
      item.dependencies[index] = canary;
      promoted.push(item.name);
    }
  }
  return promoted;
}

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
      "ui-hit-area-choice",
    ],
  ],
]);
// Remove these holds once the spatial click regressions are fixed in canary.
const STABLE_PRESET_HOLDS = new Set([
  "number-input", // #1210: Increase captures clicks inside the field's right edge.
  "zoom-hud", // #1210: Reset captures clicks inside Zoom in's right edge.
]);
const DENSE_TARGET_RULES = new Set(["HIT_AREA", "ui-hit-area", "--target-min"]);
const codePrinter = ts.createPrinter({ removeComments: true });
const packageEntry = fileURLToPath(
  new URL("../../../packages/ui/src/index.ts", import.meta.url),
);
const packageRulesByRange = new Map<
  string,
  (name: string) => readonly string[]
>();

export function missingUiPresetRules(source: string, range: string): string[] {
  const gaps = PRESET_GAPS.get(range);
  if (!gaps?.some((marker) => source.includes(marker))) return [];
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
  return gaps.filter((marker) => tokens.has(marker));
}

/** Derive package dependencies from the runtime bindings behind the root exports. */
function packagePresetRules(range: string) {
  const cached = packageRulesByRange.get(range);
  if (cached) return cached;

  const options: ts.CompilerOptions = {
    jsx: ts.JsxEmit.Preserve,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    noLib: true,
    types: [],
  };
  const host = ts.createCompilerHost(options);
  const moduleCache = ts.createModuleResolutionCache(
    host.getCurrentDirectory(),
    host.getCanonicalFileName,
    options,
  );
  const program = ts.createProgram([packageEntry], options, {
    ...host,
    // Only runtime declarations inside this package can add a preset dependency.
    resolveModuleNameLiterals: (literals, from) =>
      literals.map(({ text }) =>
        text.startsWith(".")
          ? ts.resolveModuleName(text, from, options, host, moduleCache)
          : { resolvedModule: undefined },
      ),
  });
  const checker = program.getTypeChecker();
  const entry = program.getSourceFile(packageEntry);
  const root = entry && checker.getSymbolAtLocation(entry);
  if (!root) {
    throw new Error(`Cannot read ${UI_PACKAGE} exports at ${packageEntry}.`);
  }

  const binding = (symbol: ts.Symbol | undefined) =>
    symbol && (symbol.flags & ts.SymbolFlags.Alias)
      ? checker.getAliasedSymbol(symbol).valueDeclaration
      : symbol?.valueDeclaration;
  const declarations = new Map<
    ts.Declaration,
    { rules: string[]; references: Set<ts.Declaration> }
  >();

  function inspect(declaration: ts.Declaration) {
    const cached = declarations.get(declaration);
    if (cached) return cached;
    const file = declaration.getSourceFile();
    const references = new Set<ts.Declaration>();
    function visit(node: ts.Node) {
      if (ts.isTypeNode(node)) return;
      if (ts.isIdentifier(node)) {
        const target = binding(checker.getSymbolAtLocation(node));
        if (
          target &&
          (target.getSourceFile() !== file ||
            target.pos < declaration.pos ||
            target.end > declaration.end)
        ) {
          references.add(target);
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(declaration);
    const result = {
      rules: missingUiPresetRules(declaration.getText(), range),
      references,
    };
    declarations.set(declaration, result);
    return result;
  }

  const exports = new Map(
    checker.getExportsOfModule(root).map((symbol) => [symbol.name, symbol]),
  );
  const byExport = new Map<string, readonly string[]>();
  function rulesForExport(name: string): readonly string[] {
    const cachedRules = byExport.get(name);
    if (cachedRules) return cachedRules;
    const declaration = binding(exports.get(name));
    if (!declaration) return [];
    const rules = new Set<string>();
    const reachable = new Set([declaration]);
    for (const target of reachable) {
      const { rules: found, references } = inspect(target);
      for (const rule of found) rules.add(rule);
      for (const reference of references) reachable.add(reference);
    }
    // Calendar fixes the size of its day and navigation controls in every mode.
    const result = [...rules].filter(
      (rule) =>
        range !== "^0.4.0" ||
        name !== "Calendar" ||
        !DENSE_TARGET_RULES.has(rule),
    );
    byExport.set(name, result);
    return result;
  }
  packageRulesByRange.set(range, rulesForExport);
  return rulesForExport;
}

export function missingItemUiPresetRules(
  sources: ReadonlyMap<string, string>,
  range: string,
  itemName: string,
): string[] {
  if (!PRESET_GAPS.has(range)) return [];
  if (range === "^0.4.0" && STABLE_PRESET_HOLDS.has(itemName)) return [];
  const files = new Map<string, string>();
  const helpers = new Set<string>();
  const missing = new Set<string>();
  // The dense TagGroup relies on the fallback in its copied hit-area helper.
  const portableTagGroup =
    range === "^0.4.0" &&
    itemName === "tag-group" &&
    sources.has(`${REGISTRY_HELPER_DIR}/vllnt-hit-area.ts`);
  let helpersUsePresetRules = false;

  for (const [path, source] of sources) {
    // shadcn installs component and helper files side by side.
    const name = `/${basename(path)}`;
    files.set(name, source);
    for (const imported of importedNames(source, UI_PACKAGE, {
      runtimeOnly: true,
    })) {
      // The copied Calendar uses the same dense scope around CalendarMonths.
      const denseMonths =
        range === "^0.4.0" &&
        itemName === "calendar" &&
        imported === "CalendarMonths";
      for (const rule of packagePresetRules(range)(imported)) {
        if (!denseMonths || !DENSE_TARGET_RULES.has(rule)) missing.add(rule);
      }
    }
    const rules = missingUiPresetRules(source, range);
    if (dirname(path) === REGISTRY_HELPER_DIR) {
      helpers.add(name);
      helpersUsePresetRules ||= rules.length > 0;
    } else {
      for (const rule of rules) {
        if (!portableTagGroup || rule !== "HIT_AREA") missing.add(rule);
      }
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
          if (
            portableTagGroup &&
            declaration.getSourceFile().fileName === "/vllnt-hit-area.ts" &&
            DENSE_TARGET_RULES.has(rule)
          )
            continue;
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
