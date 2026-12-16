/**
 * MDX example props check (issue #1143)
 *
 * Every `tsx` / `jsx` code fence in the component docs is an example that people and agents copy.
 * This check reads each JSX element in those fences, resolves the tag to the exported component,
 * and fails when an attribute is not a prop of that component's props type.
 *
 * - Scanned: `packages/ui/src/components/**\/*.mdx` and `apps/registry/content/**\/*.mdx`.
 * - A tag imported in the fence from `@vllnt/ui-native` is checked against the native package;
 *   a tag imported from any other module than `@vllnt/ui` is skipped. A tag with no import is
 *   looked up in the mdx file's own component folder first, then in the `@vllnt/ui` root index.
 * - A union props type passes when any member has the prop. `key` and `data-*` always pass.
 * - A tag imported from `@vllnt/ui` or `@vllnt/ui-native` that the package does not export fails.
 *   A tag with no import that resolves to no library export (local helpers, icons) is skipped.
 * - A package tsconfig that cannot be read or parsed (for example a missing `extends`) throws,
 *   so a broken environment fails the check instead of resolving every tag to nothing.
 *
 * The props come from the TypeScript checker, not from the text resolver in `generate-docs.ts`:
 * that resolver reads one source file and cannot see props inherited from React or DOM types.
 *
 * Usage: tsx scripts/check-mdx-props.ts (runs inside `pnpm -F @vllnt/ui lint`)
 */

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import ts from "typescript";

/** A package whose exports the examples may use. */
export interface PackageSource {
  /** The package's root index (`src/index.ts`). */
  entry: string;
  /** Extra root files, such as ambient declarations or files the index does not reach. */
  roots?: string[];
  /** The tsconfig whose compiler options load the package. */
  tsconfig: string;
}

/** One mdx file to check. */
export interface MdxFile {
  /** The component folder whose exports the file's examples use without an import. */
  componentDirectory?: string;
  /** The path printed in findings. */
  path: string;
  text: string;
}

/**
 * A JSX attribute that is not a prop of the component it is set on (`prop`), or a tag imported
 * from a library package that the package does not export (`notExportedBy`).
 */
export type Finding = {
  component: string;
  file: string;
  line: number;
} & ({ notExportedBy: string } | { prop: string });

/** Checks the examples of one mdx file. */
export interface MdxPropsChecker {
  check(file: MdxFile): Finding[];
}

const NATIVE_MODULE = /^@vllnt\/ui-native(?:\/|$)/;
const WEB_MODULE = /^@vllnt\/ui(?:\/|$)/;
const FENCE_OPEN = /^\s*```(?:tsx|jsx)\b/;
const FENCE_CLOSE = /^\s*```\s*$/;

/** The checker and export lookup for one package, built on first use. */
function loadPackage(source: PackageSource) {
  const config = ts.readConfigFile(source.tsconfig, ts.sys.readFile);
  const parsed = ts.parseJsonConfigFileContent(
    config.config,
    ts.sys,
    dirname(source.tsconfig),
  );
  const errors = [
    ...(config.error ? [config.error] : []),
    ...parsed.errors.filter(
      (error) => error.category === ts.DiagnosticCategory.Error,
    ),
  ];
  if (errors.length > 0) {
    const messages = errors.map((error) =>
      ts.flattenDiagnosticMessageText(error.messageText, "\n"),
    );
    throw new Error(
      `check-mdx-props: cannot load ${source.tsconfig}:\n  ${messages.join("\n  ")}`,
    );
  }
  const program = ts.createProgram({
    options: { ...parsed.options, noEmit: true, types: [] },
    rootNames: [source.entry, ...(source.roots ?? [])],
  });
  if (!program.getSourceFile(source.entry)) {
    throw new Error(`check-mdx-props: cannot load ${source.entry}`);
  }
  const checker = program.getTypeChecker();
  const exportCache = new Map<string, Map<string, ts.Symbol>>();

  function exportsOf(file: string): Map<string, ts.Symbol> {
    let cached = exportCache.get(file);
    if (cached) return cached;
    cached = new Map();
    const sourceFile = program.getSourceFile(file);
    const moduleSymbol = sourceFile && checker.getSymbolAtLocation(sourceFile);
    if (moduleSymbol)
      for (const symbol of checker.getExportsOfModule(moduleSymbol))
        cached.set(symbol.name, symbol);
    exportCache.set(file, cached);
    return cached;
  }

  const rootFiles = new Set(program.getRootFileNames());
  const directoryCache = new Map<string, Map<string, ts.Symbol>>();
  function directoryExports(directory: string): Map<string, ts.Symbol> {
    let cached = directoryCache.get(directory);
    if (cached) return cached;
    cached = new Map();
    for (const file of rootFiles) {
      if (dirname(file) === directory)
        for (const [name, symbol] of exportsOf(file)) cached.set(name, symbol);
    }
    directoryCache.set(directory, cached);
    return cached;
  }

  /**
   * Resolves `Name` or `Name.Part`. Returns undefined when the package has no such export, and
   * `types: undefined` when the export is not a component.
   */
  function component(
    tag: string,
    directory?: string,
  ): { types: ts.Type[] | undefined } | undefined {
    const [base = "", ...parts] = tag.split(".");
    let symbol =
      (directory && directoryExports(directory).get(base)) ||
      exportsOf(source.entry).get(base);
    if (!symbol) return undefined;
    if (symbol.flags & ts.SymbolFlags.Alias)
      symbol = checker.getAliasedSymbol(symbol);
    const declaration = symbol.valueDeclaration ?? symbol.declarations?.[0];
    if (!declaration) return { types: undefined };
    let type = checker.getTypeOfSymbolAtLocation(symbol, declaration);
    for (const part of parts) {
      const property = checker.getPropertyOfType(type, part);
      if (!property) return undefined;
      type = checker.getTypeOfSymbolAtLocation(property, declaration);
    }
    const signatures = [
      ...type.getCallSignatures(),
      ...type.getConstructSignatures(),
    ];
    const parameters = signatures.flatMap((signature) =>
      signature.getParameters().slice(0, 1),
    );
    if (parameters.length === 0) return { types: undefined };
    return {
      types: parameters.map((parameter) =>
        checker.getTypeOfSymbolAtLocation(parameter, declaration),
      ),
    };
  }

  function hasProp(types: ts.Type[], name: string): boolean {
    const accepts = (type: ts.Type): boolean => {
      if (type.flags & ts.TypeFlags.Any) return true;
      if (type.isUnion()) return type.types.some(accepts);
      const apparent = checker.getApparentType(type);
      return Boolean(
        checker.getPropertyOfType(apparent, name) ??
        checker.getIndexInfoOfType(apparent, ts.IndexKind.String),
      );
    };
    return types.some(accepts);
  }

  return { component, hasProp };
}

type LoadedPackage = ReturnType<typeof loadPackage>;

/** The module each name in a fence is imported from, keyed by local name. */
function importsOf(
  file: ts.SourceFile,
): Map<string, { imported: string; module: string }> {
  const imports = new Map<string, { imported: string; module: string }>();
  for (const statement of file.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier)
    )
      continue;
    const module = statement.moduleSpecifier.text;
    const clause = statement.importClause;
    if (clause?.name)
      imports.set(clause.name.text, { imported: "default", module });
    const bindings = clause?.namedBindings;
    if (bindings && ts.isNamedImports(bindings)) {
      for (const element of bindings.elements) {
        imports.set(element.name.text, {
          imported: (element.propertyName ?? element.name).text,
          module,
        });
      }
    }
  }
  return imports;
}

/**
 * Checks mdx files against the web package and, when an example imports it, the native one.
 *
 * @param packages - The web package, and the native package for `@vllnt/ui-native` imports.
 * @returns A checker that loads each package on first use.
 * @example createMdxPropsChecker({ web }).check({ path: "a.mdx", text })
 */
export function createMdxPropsChecker(packages: {
  native?: PackageSource;
  web: PackageSource;
}): MdxPropsChecker {
  const loaded = new Map<PackageSource, LoadedPackage>();
  const load = (source: PackageSource) => {
    let result = loaded.get(source);
    if (!result) {
      result = loadPackage(source);
      loaded.set(source, result);
    }
    return result;
  };

  /** Picks the package and export name for a tag, or undefined to skip it. */
  function target(tag: string, imports: ReturnType<typeof importsOf>) {
    const [base = "", ...parts] = tag.split(".");
    const imported = imports.get(base);
    if (!imported)
      return {
        module: undefined,
        name: tag,
        source: packages.web,
        useDirectory: true,
      };
    const name = [imported.imported, ...parts].join(".");
    if (NATIVE_MODULE.test(imported.module))
      return (
        packages.native && {
          module: imported.module,
          name,
          source: packages.native,
          useDirectory: false,
        }
      );
    if (WEB_MODULE.test(imported.module))
      return {
        module: imported.module,
        name,
        source: packages.web,
        useDirectory: true,
      };
    return undefined;
  }

  function check(file: MdxFile): Finding[] {
    const findings: Finding[] = [];
    const lines = file.text.split("\n");
    const lineAt = (index: number): string => lines[index] ?? "";
    for (let open = 0; open < lines.length; open++) {
      if (!FENCE_OPEN.test(lineAt(open))) continue;
      let close = open + 1;
      while (close < lines.length && !FENCE_CLOSE.test(lineAt(close))) close++;
      const code = lines.slice(open + 1, close).join("\n");
      const block = ts.createSourceFile(
        "example.tsx",
        code,
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TSX,
      );
      const imports = importsOf(block);
      const lineOf = (node: ts.Node): number =>
        open +
        2 +
        block.getLineAndCharacterOfPosition(node.getStart(block)).line;
      const visit = (node: ts.Node): void => {
        if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
          const tag = node.tagName.getText(block);
          const resolved = /^[A-Z]/.test(tag)
            ? target(tag, imports)
            : undefined;
          if (resolved) {
            const checker = load(resolved.source);
            const found = checker.component(
              resolved.name,
              resolved.useDirectory ? file.componentDirectory : undefined,
            );
            if (!found && resolved.module) {
              findings.push({
                component: tag,
                file: file.path,
                line: lineOf(node),
                notExportedBy: resolved.module,
              });
            }
            const types = found?.types;
            for (const attribute of types ? node.attributes.properties : []) {
              if (!types || !ts.isJsxAttribute(attribute)) continue;
              const prop = attribute.name.getText(block);
              if (
                prop === "key" ||
                prop.startsWith("data-") ||
                checker.hasProp(types, prop)
              )
                continue;
              findings.push({
                component: tag,
                file: file.path,
                line: lineOf(attribute),
                prop,
              });
            }
          }
        }
        ts.forEachChild(node, visit);
      };
      visit(block);
      open = close;
    }
    return findings;
  }

  return { check };
}

/**
 * The error line for a finding: file, line, component, and the prop or the package.
 *
 * @param finding - The finding to print.
 * @returns `file:line: <Component> has no prop "name"` or `file:line: <Component> is not exported by <package>`.
 */
export function formatFinding(finding: Finding): string {
  const where = `${finding.file}:${finding.line}: <${finding.component}>`;
  return "prop" in finding
    ? `${where} has no prop "${finding.prop}"`
    : `${where} is not exported by ${finding.notExportedBy}`;
}

/** Component source files (not stories, tests or fixtures) under `src/components`. */
function componentFiles(packageRoot: string): string[] {
  return execFileSync("git", ["ls-files", "src/components/*.tsx"], {
    cwd: packageRoot,
    encoding: "utf8",
  })
    .split("\n")
    .filter(
      (file) =>
        file && !/\.(?:stories|test|visual|fixture|spec)\.tsx$/.test(file),
    )
    .map((file) => join(packageRoot, file));
}

function main(): void {
  const packageRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
  const repoRoot = join(packageRoot, "../..");
  const nativeRoot = join(repoRoot, "packages/ui-native");
  const checker = createMdxPropsChecker({
    native: {
      entry: join(nativeRoot, "src/index.ts"),
      tsconfig: join(nativeRoot, "tsconfig.json"),
    },
    web: {
      entry: join(packageRoot, "src/index.ts"),
      roots: [
        join(packageRoot, "src/types/side-effect-imports.d.ts"),
        ...componentFiles(packageRoot),
      ],
      tsconfig: join(packageRoot, "tsconfig.json"),
    },
  });

  const files = execFileSync(
    "git",
    [
      "ls-files",
      "packages/ui/src/components/*.mdx",
      "apps/registry/content/*.mdx",
    ],
    { cwd: repoRoot, encoding: "utf8" },
  )
    .split("\n")
    .filter(Boolean);
  const findings = files.flatMap((file) => {
    const absolute = join(repoRoot, file);
    return checker.check({
      componentDirectory: file.startsWith("packages/ui/")
        ? dirname(absolute)
        : undefined,
      path: relative(repoRoot, absolute),
      text: readFileSync(absolute, "utf8"),
    });
  });

  if (findings.length > 0) {
    console.error(
      `${findings.length} problem(s) in mdx examples: a prop the component does not have, or a component the package does not export:\n`,
    );
    for (const finding of findings)
      console.error(`  ${formatFinding(finding)}`);
    console.error(
      "\nUse a real prop of the component's props type and a real export of the package.",
    );
    process.exit(1);
  }
  console.log(
    `OK: ${files.length} mdx file(s); every JSX prop in their tsx/jsx examples exists on the component.`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
