/**
 * The names a docs page's `## Import` block imports from the `@vllnt/ui` root. `storybook:verify`
 * checks that each is a root export of that name, and `generate-docs` writes them under the
 * names the root exports. Kept free of file reads so `scripts/api-docs.test.mjs` can test it.
 *
 * Only `import { … } from "@vllnt/ui"` lines are checked, in either quote style. Type-only
 * imports (`import type { … }`, `{ type X }`) and subpath imports (`@vllnt/ui/button`) are
 * skipped.
 */

const DOCS_IMPORT_BLOCK_PATTERN = /## Import\s*\n+```tsx\n([\s\S]*?)```/;
const ROOT_IMPORT_PATTERN = /import\s*\{([^}]*)\}\s*from\s*(["'])@vllnt\/ui\2/g;

/**
 * The names a docs page tells readers to import from the `@vllnt/ui` root: the name before
 * `as` for an alias (`Quiz as MyQuiz` → `Quiz`).
 */
export function docsRootImports(docsSource: string): string[] {
  const block = docsSource.match(DOCS_IMPORT_BLOCK_PATTERN)?.[1] ?? "";
  return [...block.matchAll(ROOT_IMPORT_PATTERN)].flatMap(
    ([, specifiers = ""]) =>
      specifiers
        .split(",")
        .map((part) => part.trim())
        .filter((part) => part && !part.startsWith("type "))
        .map((part) => part.split(/\s+as\s+/)[0] ?? part),
  );
}

/** The root export spelled like `name` apart from letter case (`MdxContent` → `MDXContent`). */
export function closestExport(
  name: string,
  exported: Set<string>,
): string | undefined {
  const wanted = name.toLowerCase();
  return [...exported].find((candidate) => candidate.toLowerCase() === wanted);
}

/**
 * What is wrong with a page's `## Import` block, one message per name, each naming the fix.
 *
 * @param page the page path shown in each message
 * @param exported every value name the `@vllnt/ui` root exports
 * @param ownRenames the page's own module's local names the root exports under another name
 *   (`ContentCard` → `ProgressCard`)
 */
export function docsImportProblems(
  page: string,
  docsSource: string,
  exported: Set<string>,
  ownRenames: Map<string, string> = new Map(),
): string[] {
  return docsRootImports(docsSource).flatMap((imported) => {
    const rootName = ownRenames.get(imported);
    if (rootName) {
      return [
        `${page}: imports ${imported}, but @vllnt/ui exports this module's ${imported} as ${rootName}. Write ${rootName} in the ## Import block.`,
      ];
    }
    if (exported.has(imported)) return [];
    const closest = closestExport(imported, exported);
    return [
      closest
        ? `${page}: imports ${imported}, which @vllnt/ui does not export. Write ${closest} in the ## Import block.`
        : `${page}: imports ${imported}, which @vllnt/ui does not export. Remove it from the ## Import block or use the name src/components/index.ts exports.`,
    ];
  });
}

/**
 * The names a generated `## Import` block lists for a component file's exports: each under the
 * name the root exports it as (`ContentCard` → `ProgressCard`), once, leaving out names the root
 * does not export. With no `rootNames` (a module outside the barrel) the names stay as they are.
 *
 * @param rootNames the module's local names -> the names the `@vllnt/ui` root exports them as
 */
export function importBlockNames(
  localNames: string[],
  rootNames: ReadonlyMap<string, string>,
): string[] {
  if (rootNames.size === 0) return [...new Set(localNames)];
  return [
    ...new Set(localNames.flatMap((local) => rootNames.get(local) ?? [])),
  ];
}
