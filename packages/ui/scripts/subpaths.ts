/**
 * Per-component subpath exports (`@vllnt/ui/button`, `@vllnt/ui/toggle-group`).
 *
 * The root `@vllnt/ui` entry is a barrel. A Next.js server component that
 * imports it makes every `"use client"` module the barrel reaches a client
 * reference, so a route ships client JS for components it never renders.
 * A subpath reaches only its own component's modules.
 *
 * The subpaths are derived from the barrel, so they cannot drift from it:
 * one subpath per component directory named in `src/components/index.ts`,
 * re-exporting exactly the names the root exports from that directory, plus
 * `utils` for `cn` and `cx` and `theme-cookie` for the theme cookie script and
 * writer, which a page with no React imports without React. `scripts/write-subpaths.ts` calls `writeSubpaths` after
 * tsup; `package.json` maps `./*` to `dist/subpaths/*.js` and `*.d.ts`.
 *
 * Each `.js` file re-exports from the directory's own modules and carries no
 * client directive of its own, so it reaches the client modules of that
 * directory only: `button` is server-safe, while `spinner` and `chart` mix a
 * server-safe module with a client one and bring both.
 * Each `.d.ts` file re-exports the same names from the root declarations.
 *
 * The same step also flattens the root `dist/index.js`: tsup emits it as
 * `export * from "./components/index.js"`, a barrel inside a barrel. Next's
 * `optimizePackageImports` (webpack) maps a name found behind a nested
 * `export *` to the nested barrel file, not to the module that defines it, so
 * one root import still reached every component and every `"use client"`
 * module became a client entry of the page (issue #882). The flat root
 * re-exports each component name straight from its own module.
 */

import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

import ts from "typescript";

type ExportName = { exported: string; local: string };

/** One `@vllnt/ui/<name>` subpath. */
export type Subpath = {
  /** Runtime exports, grouped by the module they come from (relative to `src`). */
  modules: { names: ExportName[]; specifier: string }[];
  name: string;
  /** Type-only exports. */
  types: string[];
};

type Entry = ExportName & { isTypeOnly: boolean; specifier: string };

/** A barrel specifier inside `src/components`. */
const COMPONENT_SPECIFIER = /^\.\/[a-z]+\/[a-z0-9-]+(?:\/[a-z0-9-]+)?$/;

/** Root-index modules outside the barrel that get a subpath of their own. */
export const LIBRARY_SUBPATHS: Record<string, string> = {
  "./lib/cx": "utils",
  "./lib/shell-theme-cookie": "theme-cookie",
  "./lib/utils": "utils",
};

/** The `export { … } from "…"` statements of a file. */
function exportStatements(
  source: string,
  fileName: string,
): { elements: Entry[]; specifier: string; text: string }[] {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest);
  return file.statements.flatMap((statement) => {
    if (!ts.isExportDeclaration(statement)) return [];
    const specifier = statement.moduleSpecifier;
    const clause = statement.exportClause;
    const text = statement.getText(file);
    if (!specifier || !ts.isStringLiteral(specifier)) {
      throw new Error(`${fileName}: unsupported export: ${text}`);
    }
    const elements =
      clause && ts.isNamedExports(clause)
        ? clause.elements.map((element) => ({
            exported: element.name.text,
            isTypeOnly: statement.isTypeOnly || element.isTypeOnly,
            local: (element.propertyName ?? element.name).text,
            specifier: specifier.text,
          }))
        : [];
    return [{ elements, specifier: specifier.text, text }];
  });
}

function addEntry(
  subpaths: Map<string, Subpath>,
  name: string,
  entry: Entry,
): void {
  const subpath = subpaths.get(name) ?? { modules: [], name, types: [] };
  subpaths.set(name, subpath);
  if (entry.isTypeOnly) {
    if (!subpath.types.includes(entry.exported)) {
      subpath.types.push(entry.exported);
    }
    return;
  }
  let module = subpath.modules.find(
    (candidate) => candidate.specifier === entry.specifier,
  );
  if (!module) {
    module = { names: [], specifier: entry.specifier };
    subpath.modules.push(module);
  }
  if (!module.names.some((known) => known.exported === entry.exported)) {
    module.names.push({ exported: entry.exported, local: entry.local });
  }
}

/**
 * Builds the subpath list from the barrel (`src/components/index.ts`) and the
 * root index (`src/index.ts`). Throws on any export shape it cannot mirror, so
 * a barrel change can never drop a name silently.
 */
export function collectSubpaths(
  componentsIndex: string,
  rootIndex: string,
): Subpath[] {
  const subpaths = new Map<string, Subpath>();

  const barrel = ts.createSourceFile(
    "components/index.ts",
    componentsIndex,
    ts.ScriptTarget.Latest,
  );
  for (const statement of barrel.statements) {
    if (!ts.isExportDeclaration(statement)) {
      throw new Error(
        `components/index.ts: unsupported statement: ${statement.getText(barrel)}`,
      );
    }
  }

  for (const statement of exportStatements(
    componentsIndex,
    "components/index.ts",
  )) {
    // `./<level>/<directory>` or `./<level>/<directory>/<module>`.
    const path = statement.specifier.replace(/^\.\//, "");
    const directory = COMPONENT_SPECIFIER.test(statement.specifier)
      ? path.split("/")[1]
      : undefined;
    if (!directory || statement.elements.length === 0) {
      throw new Error(
        `components/index.ts: unsupported export: ${statement.text}`,
      );
    }
    for (const entry of statement.elements) {
      addEntry(subpaths, directory, {
        ...entry,
        specifier: `./components/${path}`,
      });
    }
  }

  for (const name of Object.values(LIBRARY_SUBPATHS)) {
    if (subpaths.has(name)) {
      throw new Error(`Subpath "${name}" is both a component and a library.`);
    }
  }
  const exportedLibraries = new Set<string>();
  for (const statement of exportStatements(rootIndex, "index.ts")) {
    const name = LIBRARY_SUBPATHS[statement.specifier];
    if (!name) continue;
    exportedLibraries.add(statement.specifier);
    for (const entry of statement.elements) addEntry(subpaths, name, entry);
  }
  for (const specifier of Object.keys(LIBRARY_SUBPATHS)) {
    if (!exportedLibraries.has(specifier)) {
      throw new Error(`src/index.ts no longer exports ${specifier}.`);
    }
  }

  return [...subpaths.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Renders the `.js` and `.d.ts` files of one subpath. */
export function renderSubpath(
  subpath: Subpath,
  resolveModule: (specifier: string) => string,
): { declarations: string; module: string } {
  const header =
    "// Generated by scripts/subpaths.ts from the @vllnt/ui barrel. Do not edit.\n";
  const moduleLines = subpath.modules.map(
    ({ names, specifier }) =>
      `export { ${names
        .map(({ exported, local }) =>
          local === exported ? local : `${local} as ${exported}`,
        )
        .join(", ")} } from "${resolveModule(specifier)}";`,
  );
  const declarationNames = [
    ...subpath.modules.flatMap(({ names }) =>
      names.map(({ exported }) => exported),
    ),
    ...subpath.types.map((name) => `type ${name}`),
  ];

  return {
    declarations: `${header}export { ${declarationNames.join(", ")} } from "../index.js";\n`,
    // A type-only subpath still needs a module to resolve at runtime.
    module: `${header}${moduleLines.length > 0 ? moduleLines.join("\n") : "export {};"}\n`,
  };
}

/** The star export tsup emits for the components barrel in `dist/index.js`. */
const COMPONENTS_STAR_EXPORT = 'export * from "./components/index.js";';
const FLAT_ROOT_MARKER =
  "// Component exports flattened by scripts/subpaths.ts (issue #882).";

/**
 * The runtime exports of the components barrel, one entry per module, in the
 * order the barrel first names each module. That is the order tsup emitted the
 * old nested barrel in, so bundles that take every export keep their layout.
 */
function componentModules(
  componentsIndex: string,
): { names: ExportName[]; specifier: string }[] {
  const modules = new Map<string, ExportName[]>();
  for (const statement of exportStatements(
    componentsIndex,
    "components/index.ts",
  )) {
    const specifier = `./components/${statement.specifier.replace(/^\.\//, "")}`;
    for (const { exported, isTypeOnly, local } of statement.elements) {
      if (isTypeOnly) continue;
      const names = modules.get(specifier) ?? [];
      modules.set(specifier, names);
      if (!names.some((known) => known.exported === exported)) {
        names.push({ exported, local });
      }
    }
  }
  return [...modules].map(([specifier, names]) => ({ names, specifier }));
}

/**
 * Replaces the components star export of the built root module with one
 * `export { … } from` per component module, in barrel order, so the root
 * names the module that defines each export.
 *
 * @param rootModule - The built `dist/index.js`.
 * @param componentsIndex - The source of `src/components/index.ts`.
 * @param resolveModule - Maps a `./components/…` specifier to its built path.
 * @returns The flat root module.
 */
export function renderFlatRoot(
  rootModule: string,
  componentsIndex: string,
  resolveModule: (specifier: string) => string,
): string {
  const starExports = rootModule.split(COMPONENTS_STAR_EXPORT).length - 1;
  if (starExports !== 1) {
    throw new Error(
      `dist/index.js has ${starExports} \`${COMPONENTS_STAR_EXPORT}\` lines, expected 1. Run the full build.`,
    );
  }
  const lines = componentModules(componentsIndex).map(
    ({ names, specifier }) =>
      `export { ${names
        .map(({ exported, local }) =>
          local === exported ? local : `${local} as ${exported}`,
        )
        .join(", ")} } from "${resolveModule(specifier)}";`,
  );
  return rootModule.replace(
    COMPONENTS_STAR_EXPORT,
    [FLAT_ROOT_MARKER, ...lines].join("\n"),
  );
}

/** A `./components/…` or `./lib/…` specifier's built file, relative to `dist`. */
function builtModule(distribution: string, specifier: string): string {
  const path = specifier.slice(2);
  const target = resolve(distribution, path);
  if (existsSync(`${target}.js`)) return `${path}.js`;
  if (existsSync(join(target, "index.js"))) return `${path}/index.js`;
  throw new Error(`No built module for ${specifier} in ${distribution}.`);
}

/**
 * Writes `dist/subpaths/<name>.js` and `.d.ts` for every subpath, and
 * flattens `dist/index.js` (see `renderFlatRoot`).
 */
export async function writeSubpaths(packageDirectory: string): Promise<number> {
  const source = join(packageDirectory, "src");
  const distribution = join(packageDirectory, "dist");
  const componentsIndex = await readFile(
    join(source, "components/index.ts"),
    "utf8",
  );
  const subpaths = collectSubpaths(
    componentsIndex,
    await readFile(join(source, "index.ts"), "utf8"),
  );
  const output = join(distribution, "subpaths");
  await mkdir(output, { recursive: true });

  await Promise.all(
    subpaths.map(async (subpath) => {
      const files = renderSubpath(
        subpath,
        (specifier) => `../${builtModule(distribution, specifier)}`,
      );
      await writeFile(join(output, `${subpath.name}.js`), files.module);
      await writeFile(join(output, `${subpath.name}.d.ts`), files.declarations);
    }),
  );

  const rootFile = join(distribution, "index.js");
  const rootModule = await readFile(rootFile, "utf8");
  if (!rootModule.includes(FLAT_ROOT_MARKER)) {
    await writeFile(
      rootFile,
      renderFlatRoot(
        rootModule,
        componentsIndex,
        (specifier) => `./${builtModule(distribution, specifier)}`,
      ),
    );
  }

  return subpaths.length;
}
