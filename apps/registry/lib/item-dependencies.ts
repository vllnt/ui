import { builtinModules } from "node:module";

/** Packages every consumer app has: the shadcn CLI installs into React apps. */
const PROVIDED_BY_THE_APP = new Set(["react", "react-dom"]);

/**
 * Next.js: never an item dependency, since an item that imports it works in a
 * Next.js app alone. `registry:integrity` limits which items may import it.
 */
export const NEXT_PACKAGE = "next";

const BUILTIN_MODULES = new Set(builtinModules);

const BLOCK_COMMENT = /\/\*[\s\S]*?\*\//g;
const LINE_COMMENT = /^\s*\/\/.*$/gm;
const MODULE_SPECIFIER =
  /(?:\bfrom\s+|^\s*import\s+|\bimport\s*\(\s*)["']([^"']+)["']/gm;

/** The versions `@vllnt/ui` declares, read from its package.json. */
export type DeclaredVersions = {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
};

/**
 * The npm package a module specifier resolves from, or `undefined` for a
 * relative path, an alias such as `@/lib/utils`, or a node builtin.
 *
 * @example packageName("@ui-sdk/react/command") // "@ui-sdk/react"
 */
export function packageName(specifier: string): string | undefined {
  if (/^[./~#]/.test(specifier) || specifier.startsWith("@/")) {
    return undefined;
  }
  if (specifier.startsWith("node:")) return undefined;
  const segments = specifier.split("/");
  const name = specifier.startsWith("@")
    ? segments.slice(0, 2).join("/")
    : segments[0];
  if (!name || BUILTIN_MODULES.has(name)) return undefined;
  return name;
}

/**
 * Every npm package a source file imports (static, side-effect, re-export or
 * dynamic `import()`), except the ones every app provides: React and React
 * DOM. Sorted, without duplicates.
 */
export function importedPackages(source: string): string[] {
  const code = source
    .replaceAll(BLOCK_COMMENT, "")
    .replaceAll(LINE_COMMENT, "");
  const names = [...code.matchAll(MODULE_SPECIFIER)]
    .map((match) => packageName(match[1] ?? ""))
    .filter(
      (name): name is string =>
        name !== undefined && !PROVIDED_BY_THE_APP.has(name),
    );
  return [...new Set(names)].sort();
}

/**
 * The package name of a registry `dependencies` entry.
 *
 * @example dependencyName("@vllnt/ui@^0.4.0") // "@vllnt/ui"
 */
export function dependencyName(entry: string): string {
  const at = entry.indexOf("@", 1);
  return at === -1 ? entry : entry.slice(0, at);
}

/**
 * A registry item's npm `dependencies`, computed from what its files import:
 * `name@range` with the range `@vllnt/ui` declares for the package, so the
 * installed file resolves the version the library ships with (`@ui-sdk/react`
 * keeps its exact pin). `uiDependency` (`@vllnt/ui@<range>`) always comes
 * first, and `next` never appears. Throws for an import `@vllnt/ui` does not
 * declare.
 */
export function itemDependencies(
  sources: readonly string[],
  declared: DeclaredVersions,
  uiDependency: string,
): string[] {
  const uiName = dependencyName(uiDependency);
  const names = [...new Set(sources.flatMap(importedPackages))]
    .filter((name) => name !== uiName && name !== NEXT_PACKAGE)
    .sort();
  const entries = names.map((name) => {
    const range =
      declared.dependencies?.[name] ??
      declared.peerDependencies?.[name] ??
      declared.devDependencies?.[name];
    if (!range) {
      throw new Error(
        `A component imports "${name}", which packages/ui/package.json does ` +
          `not declare. Add it there so the registry can pin its version.`,
      );
    }
    return `${name}@${range}`;
  });
  return [uiDependency, ...entries];
}

/**
 * The DefinitelyTyped name of a package.
 *
 * @example typesPackage("@scope/name") // "@types/scope__name"
 */
export function typesPackage(name: string): string {
  return `@types/${name.replace(/^@/, "").replace("/", "__")}`;
}

/**
 * The `@types/*` packages a registry item's files need to type-check: one for
 * each imported package whose types `@vllnt/ui` takes from DefinitelyTyped,
 * at the range packages/ui/package.json declares. Sorted.
 *
 * @example itemTypesDependencies(["react-syntax-highlighter@^16.1.2"], declared)
 * // ["@types/react-syntax-highlighter@^15.5.13"]
 */
export function itemTypesDependencies(
  dependencies: readonly string[],
  declared: DeclaredVersions,
): string[] {
  return dependencies
    .map((entry) => typesPackage(dependencyName(entry)))
    .flatMap((name) => {
      const range = declared.devDependencies?.[name];
      return range ? [`${name}@${range}`] : [];
    })
    .sort();
}

/**
 * Errors for items whose `next` imports disagree with `allowed`: an item
 * outside the list that imports `next` or `next/*`, and a listed item that no
 * longer does (drop it from the list).
 *
 * @param importsByItem - each item's name and the packages its files import
 * @param allowed - the items allowed to import `next`
 * @returns one message per disagreement, empty when they agree
 */
export function nextImportErrors(
  importsByItem: ReadonlyMap<string, readonly string[]>,
  allowed: ReadonlySet<string>,
): string[] {
  const importers = new Set(
    [...importsByItem]
      .filter(([, packages]) => packages.includes(NEXT_PACKAGE))
      .map(([name]) => name),
  );
  const unlisted = [...importers]
    .filter((name) => !allowed.has(name))
    .map(
      (name) =>
        `Item "${name}" imports "next", which an app without Next.js does ` +
        `not have. Import a framework-free API instead (see #737).`,
    );
  const stale = [...allowed]
    .filter((name) => !importers.has(name))
    .map(
      (name) =>
        `Item "${name}" no longer imports "next": remove it from ` +
        `NEXT_IMPORT_ALLOWLIST in scripts/check-registry-integrity.ts.`,
    );
  return [...unlisted, ...stale];
}
