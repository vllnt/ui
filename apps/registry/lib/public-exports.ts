import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

import ts from "typescript";

import { dynamicImportedNames } from "./dynamic-package-exports";

const EXPORT_LIST = /export\s+(?:type\s+)?{([^}]*)}/g;
const EXPORT_STAR = /export\s+\*\s+from\s+["'](\.{1,2}\/[^"']+)["']/g;

const listNames = (list: string): string[] =>
  list
    .split(",")
    .map((entry) => entry.replace(/^\s*type\s+/, "").trim())
    .filter(Boolean)
    .map(
      (binding) =>
        binding
          .split(/\s+as\s+/)
          .at(-1)
          ?.trim() ?? "",
    )
    .filter(Boolean);

const resolveModule = (from: string, specifier: string): string | undefined => {
  const base = join(dirname(from), specifier);
  return [`${base}.ts`, `${base}.tsx`, join(base, "index.ts")].find(
    (candidate) => existsSync(candidate),
  );
};

/**
 * Public `@vllnt/ui` export names, read from the package's re-export chain
 * (`export { … }` lists and `export * from "./…"` re-exports).
 *
 * @param file - entry file to start from, e.g. `packages/ui/src/index.ts`.
 * @returns every exported binding name.
 */
export const collectPublicExports = (file: string): Set<string> => {
  const source = readFileSync(file, "utf8");
  const listed = [...source.matchAll(EXPORT_LIST)].flatMap(([, list]) =>
    listNames(list ?? ""),
  );
  const reexported = [...source.matchAll(EXPORT_STAR)].flatMap(
    ([, specifier]) => {
      const target = resolveModule(file, specifier ?? "");
      return target ? [...collectPublicExports(target)] : [];
    },
  );
  return new Set([...listed, ...reexported]);
};

const isTypeOnlyModule = (
  statement: ts.ExportDeclaration | ts.ImportDeclaration,
): boolean =>
  ts.isImportDeclaration(statement)
    ? statement.importClause?.phaseModifier === ts.SyntaxKind.TypeKeyword
    : statement.isTypeOnly;

function staticImportedNames(
  file: ts.SourceFile,
  packageName: string,
  runtimeOnly: boolean,
): string[] {
  return file.statements.flatMap((statement) => {
    const isImport = ts.isImportDeclaration(statement);
    if (
      (!isImport && !ts.isExportDeclaration(statement)) ||
      !statement.moduleSpecifier ||
      !ts.isStringLiteral(statement.moduleSpecifier) ||
      statement.moduleSpecifier.text !== packageName ||
      (runtimeOnly && isTypeOnlyModule(statement))
    )
      return [];

    const clause = isImport
      ? statement.importClause?.namedBindings
      : statement.exportClause;
    const names = isImport && statement.importClause?.name ? ["default"] : [];
    if (clause && (ts.isNamedImports(clause) || ts.isNamedExports(clause))) {
      names.push(
        ...clause.elements
          .filter((binding) => !runtimeOnly || !binding.isTypeOnly)
          .map((binding) => (binding.propertyName ?? binding.name).text),
      );
    }
    return names;
  });
}

/**
 * Bindings a module imports or re-exports by name from `packageName`,
 * including default imports, types, and dynamic member reads.
 *
 * @param source - module source text.
 * @param packageName - import specifier to match, e.g. `@vllnt/ui`.
 * @param options - enable runtime filtering to exclude type imports.
 * @returns the imported (not local) binding names.
 */
export const importedNames = (
  source: string,
  packageName: string,
  { runtimeOnly = false } = {},
): string[] => {
  const file = ts.createSourceFile(
    "shim.tsx",
    source,
    ts.ScriptTarget.Latest,
    true,
  );
  return [
    ...staticImportedNames(file, packageName, runtimeOnly),
    ...dynamicImportedNames(file, packageName),
  ];
};
