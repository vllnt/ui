/**
 * Per-component subpath exports (`@vllnt/ui-native/button`,
 * `@vllnt/ui-native/theme`).
 *
 * Metro, Expo's default bundler, does not tree-shake: an app that imports one
 * name from the `@vllnt/ui-native` root bundles every module the barrel
 * reaches. A subpath reaches only its own module and that module's imports.
 *
 * The subpaths are derived from the barrel `src/index.ts`, so they cannot
 * drift from it:
 * - `export * from "./components/<level>/<name>/<name>"` gives `<name>`, with
 *   every name that module exports;
 * - a named export from `./primitives/<name>` gives `<name>`;
 * - named exports from `./theme/*` give `theme` (`ThemeProvider`, `useTheme`,
 *   the glass availability provider).
 * Any other barrel shape throws, so a barrel change can never drop a name
 * silently. `scripts/write-subpaths.test.mjs` checks the result against the
 * names TypeScript sees on the barrel.
 *
 * Each `dist/subpaths/<name>.js` re-exports the names from that module's own
 * built file. Each `.d.ts` re-exports the same names, plus the type-only
 * ones, from the bundled root declarations. `package.json` maps `./*` to them.
 *
 * Usage: node scripts/write-subpaths.mjs (the `build` script runs it after tsup
 * exits, once the DTS build has cleaned and written `dist/index.d.ts`).
 */

import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import ts from "typescript";

const COMPONENT_EXPORT =
  /^\.\/components\/(?:atoms|molecules|organisms|templates)\/([a-z0-9-]+)\/([a-z0-9-]+)$/;
const PRIMITIVE_EXPORT = /^\.\/primitives\/([a-z0-9-]+)$/;
const THEME_EXPORT = /^\.\/theme\/[a-z0-9-]+$/;

const parse = (source, fileName) =>
  ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, false, ts.ScriptKind.TSX);

const hasModifier = (node, kind) =>
  ts.canHaveModifiers(node) &&
  (ts.getModifiers(node) ?? []).some((modifier) => modifier.kind === kind);

/** Top-level local names of a module: true for a value, false for a type. */
function localDeclarations(file) {
  const locals = new Map();
  for (const statement of file.statements) {
    if (
      ts.isFunctionDeclaration(statement) ||
      ts.isClassDeclaration(statement) ||
      ts.isEnumDeclaration(statement)
    ) {
      if (statement.name) locals.set(statement.name.text, true);
    } else if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (!ts.isIdentifier(declaration.name)) {
          throw new Error(
            `${file.fileName}: destructured top-level declarations are not supported: ${statement.getText(file)}`,
          );
        }
        locals.set(declaration.name.text, true);
      }
    } else if (
      ts.isTypeAliasDeclaration(statement) ||
      ts.isInterfaceDeclaration(statement)
    ) {
      // A merged value of the same name wins.
      if (!locals.has(statement.name.text)) locals.set(statement.name.text, false);
    } else if (ts.isImportDeclaration(statement)) {
      const clause = statement.importClause;
      if (!clause) continue;
      if (clause.name) locals.set(clause.name.text, !clause.isTypeOnly);
      const bindings = clause.namedBindings;
      if (bindings && ts.isNamedImports(bindings)) {
        for (const element of bindings.elements) {
          locals.set(element.name.text, !clause.isTypeOnly && !element.isTypeOnly);
        }
      } else if (bindings) {
        locals.set(bindings.name.text, !clause.isTypeOnly);
      }
    }
  }
  return locals;
}

/**
 * The names a module exports, each `{ name, isType }`. Throws on `export *`,
 * default exports and `export =`, which a subpath could not mirror by name.
 */
export function moduleExports(source, fileName) {
  const file = parse(source, fileName);
  const locals = localDeclarations(file);
  const names = [];
  const add = (name, isType) => {
    if (!names.some((known) => known.name === name)) names.push({ isType, name });
  };
  const unsupported = (statement) =>
    new Error(`${fileName}: unsupported export: ${statement.getText(file)}`);

  for (const statement of file.statements) {
    if (ts.isExportDeclaration(statement)) {
      const clause = statement.exportClause;
      if (!clause || !ts.isNamedExports(clause)) throw unsupported(statement);
      for (const element of clause.elements) {
        const local = (element.propertyName ?? element.name).text;
        let isType = statement.isTypeOnly || element.isTypeOnly;
        if (!isType && !statement.moduleSpecifier) {
          if (!locals.has(local)) {
            throw new Error(`${fileName}: exports ${local}, which it does not declare.`);
          }
          isType = !locals.get(local);
        }
        // With `isolatedModules`, a re-exported type must be marked `type`,
        // so an unmarked `export { x } from` is a value.
        add(element.name.text, isType);
      }
    } else if (ts.isExportAssignment(statement)) {
      throw unsupported(statement);
    } else if (hasModifier(statement, ts.SyntaxKind.ExportKeyword)) {
      if (hasModifier(statement, ts.SyntaxKind.DefaultKeyword)) {
        throw unsupported(statement);
      }
      if (ts.isVariableStatement(statement)) {
        for (const declaration of statement.declarationList.declarations) {
          if (!ts.isIdentifier(declaration.name)) throw unsupported(statement);
          add(declaration.name.text, false);
        }
      } else if (statement.name && ts.isIdentifier(statement.name)) {
        add(
          statement.name.text,
          ts.isTypeAliasDeclaration(statement) || ts.isInterfaceDeclaration(statement),
        );
      } else {
        throw unsupported(statement);
      }
    }
  }
  return names;
}

/**
 * Builds the subpath list from the barrel. `readModule(specifier)` returns the
 * source of a barrel specifier such as `./components/atoms/button/button`.
 * Each subpath is `{ name, modules: [{ specifier, names }], types }`.
 */
export async function collectSubpaths(barrelSource, readModule) {
  const barrel = parse(barrelSource, "index.ts");
  const subpaths = new Map();
  const owners = new Map();
  const add = (subpathName, specifier, { isType, name }) => {
    const owner = owners.get(name);
    if (owner && owner !== subpathName) {
      throw new Error(`index.ts: ${name} is exported by both ${owner} and ${subpathName}.`);
    }
    owners.set(name, subpathName);
    const subpath = subpaths.get(subpathName) ?? { modules: [], name: subpathName, types: [] };
    subpaths.set(subpathName, subpath);
    if (isType) {
      if (!subpath.types.includes(name)) subpath.types.push(name);
      return;
    }
    let module = subpath.modules.find((candidate) => candidate.specifier === specifier);
    if (!module) {
      module = { names: [], specifier };
      subpath.modules.push(module);
    }
    if (!module.names.includes(name)) module.names.push(name);
  };

  const componentNames = new Set();
  const otherStatements = [];
  for (const statement of barrel.statements) {
    const specifier =
      ts.isExportDeclaration(statement) &&
      statement.moduleSpecifier &&
      ts.isStringLiteral(statement.moduleSpecifier)
        ? statement.moduleSpecifier.text
        : undefined;
    if (!specifier) {
      throw new Error(`index.ts: unsupported statement: ${statement.getText(barrel)}`);
    }
    const component = specifier.match(COMPONENT_EXPORT);
    if (component && !statement.exportClause) {
      const [, directory, file] = component;
      if (directory !== file) {
        throw new Error(`index.ts: ${specifier} must be <level>/<name>/<name>.`);
      }
      if (componentNames.has(directory)) {
        throw new Error(`index.ts: two component modules are named ${directory}.`);
      }
      componentNames.add(directory);
      // react-doctor-disable-next-line react-doctor/async-await-in-loop -- reads one small source file per barrel line, in barrel order
      const names = moduleExports(await readModule(specifier), `${specifier}.tsx`);
      if (names.length === 0) throw new Error(`${specifier} exports nothing.`);
      for (const entry of names) add(directory, specifier, entry);
      continue;
    }
    otherStatements.push({ specifier, statement });
  }

  for (const { specifier, statement } of otherStatements) {
    const clause = statement.exportClause;
    const primitive = specifier.match(PRIMITIVE_EXPORT);
    const name = primitive ? primitive[1] : THEME_EXPORT.test(specifier) ? "theme" : undefined;
    if (!name || !clause || !ts.isNamedExports(clause)) {
      throw new Error(`index.ts: unsupported export: ${statement.getText(barrel)}`);
    }
    if (componentNames.has(name)) {
      throw new Error(`index.ts: subpath "${name}" is both a component and ${specifier}.`);
    }
    for (const element of clause.elements) {
      if (element.propertyName && element.propertyName.text !== element.name.text) {
        throw new Error(`index.ts: renamed exports are not supported: ${statement.getText(barrel)}`);
      }
      add(name, specifier, {
        isType: statement.isTypeOnly || element.isTypeOnly,
        name: element.name.text,
      });
    }
  }

  return [...subpaths.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Renders the `.js` and `.d.ts` files of one subpath. */
export function renderSubpath(subpath) {
  const header =
    "// Generated by scripts/write-subpaths.mjs from the @vllnt/ui-native barrel. Do not edit.\n";
  const moduleLines = subpath.modules.map(
    ({ names, specifier }) =>
      `export { ${names.join(", ")} } from "../${specifier.slice(2)}.js";`,
  );
  const declarationNames = [
    ...subpath.modules.flatMap(({ names }) => names),
    ...subpath.types.map((name) => `type ${name}`),
  ];
  return {
    declarations: `${header}export { ${declarationNames.join(", ")} } from "../index.js";\n`,
    // A type-only subpath still needs a module to resolve at runtime.
    module: `${header}${moduleLines.length > 0 ? moduleLines.join("\n") : "export {};"}\n`,
  };
}

/** Reads the source of a barrel specifier from `src`. */
function sourceReader(source) {
  return async (specifier) => {
    for (const extension of [".tsx", ".ts"]) {
      const path = join(source, `${specifier.slice(2)}${extension}`);
      if (existsSync(path)) return readFile(path, "utf8");
    }
    throw new Error(`No source module for ${specifier} in ${source}.`);
  };
}

/** The subpaths of a package directory's barrel. */
export async function packageSubpaths(packageDirectory) {
  const source = join(packageDirectory, "src");
  return collectSubpaths(
    await readFile(join(source, "index.ts"), "utf8"),
    sourceReader(source),
  );
}

/** Writes `dist/subpaths/<name>.js` and `.d.ts` for every subpath. */
export async function writeSubpaths(packageDirectory) {
  const distribution = join(packageDirectory, "dist");
  const subpaths = await packageSubpaths(packageDirectory);
  const output = join(distribution, "subpaths");
  await mkdir(output, { recursive: true });
  await Promise.all(
    subpaths.map(async (subpath) => {
      for (const { specifier } of subpath.modules) {
        const built = join(distribution, `${specifier.slice(2)}.js`);
        if (!existsSync(built)) throw new Error(`No built module for ${specifier}: ${built}`);
      }
      const files = renderSubpath(subpath);
      await writeFile(join(output, `${subpath.name}.js`), files.module);
      await writeFile(join(output, `${subpath.name}.d.ts`), files.declarations);
    }),
  );
  return subpaths.length;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const count = await writeSubpaths(resolve(import.meta.dirname, ".."));
  console.log(`Wrote ${count} subpaths to dist/subpaths.`);
}
