import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import ts from "typescript";

import { importedNames } from "../lib/public-exports";

export const REGISTRY_HELPER_DIR = "registry/default/lib";

const LIB_IMPORT = /^(?:\.\.\/)+lib\/([a-z][a-z0-9-]*)$/;
const MAX_HELPER_LINES = 100;
// The stable preset predates ui-hit-area. Keep the equivalent utilities in
// copied helpers and retain the class for the newer preset's hit-row rules.
const PORTABLE_HIT_AREA =
  "relative ui-hit-area after:absolute after:left-1/2 after:top-1/2 after:size-full after:min-h-[var(--target-min,1.5rem)] after:min-w-[var(--target-min,1.5rem)] after:-translate-x-1/2 after:-translate-y-1/2";

function helperPath(name: string): string {
  return `${REGISTRY_HELPER_DIR}/vllnt-${name}.ts`;
}

function standaloneConst(
  { initializer, name }: ts.VariableDeclaration,
  localStrings: Set<string>,
): boolean {
  if (!initializer) return false;
  const isLocalString =
    ts.isStringLiteralLike(initializer) ||
    (ts.isTemplateExpression(initializer) &&
      initializer.templateSpans.every(
        ({ expression }) =>
          ts.isIdentifier(expression) && localStrings.has(expression.text),
      ));
  if (isLocalString && ts.isIdentifier(name)) localStrings.add(name.text);
  return (
    isLocalString ||
    ts.isLiteralExpression(initializer) ||
    ts.isArrowFunction(initializer) ||
    ts.isFunctionExpression(initializer)
  );
}

/** Read a small lib module with no dependencies or module-level calls. */
function standaloneHelper(directory: string, name: string): string | undefined {
  const path = join(directory, `${name}.ts`);
  if (!existsSync(path)) return undefined;
  const source = readFileSync(path, "utf8");
  if (source.split("\n").length > MAX_HELPER_LINES) return undefined;

  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest);
  const references = ts.preProcessFile(source, true, true);
  if (
    references.importedFiles.length ||
    references.referencedFiles.length ||
    references.typeReferenceDirectives.length ||
    references.libReferenceDirectives.length
  ) {
    return undefined;
  }
  // TypeScript erases ambient declarations, so they cannot supply runtime values.
  if (
    file.statements.some(
      (statement) =>
        ts.canHaveModifiers(statement) &&
        ts.getModifiers(statement)?.some(
          (modifier) => modifier.kind === ts.SyntaxKind.DeclareKeyword,
        ),
    )
  ) {
    return undefined;
  }
  // Walk declarations in source order so interpolation uses initialized strings.
  const localStrings = new Set<string>();
  return file.statements.every(
    (statement) =>
      ts.isFunctionDeclaration(statement) ||
      ts.isInterfaceDeclaration(statement) ||
      ts.isTypeAliasDeclaration(statement) ||
      (ts.isVariableStatement(statement) &&
        (statement.declarationList.flags & ts.NodeFlags.Const) !== 0 &&
        statement.declarationList.declarations.every((declaration) =>
          standaloneConst(declaration, localStrings),
        )) ||
      ts.isExportDeclaration(statement),
  )
    ? source
    : undefined;
}

function readHelperFiles(directory: string, name: string): Map<string, string> {
  const files = new Map<string, string>();
  const source = standaloneHelper(directory, name);
  if (source !== undefined) {
    files.set(helperPath(name), source);
    return files;
  }

  // A named forwarder can ship if its target is standalone.
  const path = join(directory, `${name}.ts`);
  if (!existsSync(path)) return files;
  const forwarder = readFileSync(path, "utf8");
  const file = ts.createSourceFile(path, forwarder, ts.ScriptTarget.Latest);
  const statement = file.statements[0];
  if (
    file.statements.length !== 1 ||
    !statement ||
    !ts.isExportDeclaration(statement) ||
    !statement.exportClause ||
    !ts.isNamedExports(statement.exportClause) ||
    !statement.moduleSpecifier ||
    !ts.isStringLiteral(statement.moduleSpecifier)
  )
    return files;

  const specifier = statement.moduleSpecifier;
  const target = /^\.\/([a-z][a-z0-9-]*)$/.exec(specifier.text)?.[1];
  const targetSource = target ? standaloneHelper(directory, target) : undefined;
  if (target && targetSource !== undefined) {
    files.set(helperPath(target), targetSource);
    files.set(
      helperPath(name),
      forwarder.slice(0, specifier.getStart(file)) +
        `"./vllnt-${target}"` +
        forwarder.slice(specifier.end),
    );
  }
  return files;
}

export function inlineLibraryHelpers(
  source: string,
  directory: string,
  publishedExports: ReadonlySet<string>,
): { code: string; files: Map<string, string> } {
  const files = new Map<string, string>();
  const file = ts.createSourceFile(
    "component.tsx",
    source,
    ts.ScriptTarget.Latest,
  );
  let start = 0;
  let code = "";

  for (const statement of file.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier)
    ) {
      continue;
    }
    const specifier = statement.moduleSpecifier;
    const name = LIB_IMPORT.exec(specifier.text)?.[1];
    if (!name) continue;
    const imports = importedNames(statement.getText(file), specifier.text);
    if (imports.every((binding) => publishedExports.has(binding))) continue;

    const helpers = readHelperFiles(directory, name);
    if (helpers.size === 0) continue;

    for (const [path, content] of helpers) {
      const needsPortableHitArea =
        path === helperPath("hit-area") && !publishedExports.has("HIT_AREA");
      files.set(
        path,
        needsPortableHitArea
          ? content.replace(
              'export const HIT_AREA = "relative ui-hit-area";',
              `export const HIT_AREA = "${PORTABLE_HIT_AREA}";`,
            )
          : content,
      );
    }
    code += source.slice(start, specifier.getStart(file)) + `"./vllnt-${name}"`;
    start = specifier.end;
  }
  return { code: code + source.slice(start), files };
}
