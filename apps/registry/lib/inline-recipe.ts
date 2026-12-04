const RECIPE_IMPORT =
  /^import\s*\{[^}]*\}\s*from\s*["']\.\/([a-z][a-z0-9-]*\.recipe)["'];?[ \t]*(?:\r?\n|$)/m;

const TOP_LEVEL_CONST = /^const\s+(\w+)/gm;

/**
 * The top-level names of `recipe` that the component already uses: imported
 * before the recipe import, or declared after it.
 *
 * @param recipe - recipe text, without `export` keywords.
 * @param before - component source before the recipe import.
 * @param after - component source after the recipe import.
 * @returns each clashing name, in recipe order.
 */
const clashingNames = (
  recipe: string,
  before: string,
  after: string,
): string[] =>
  [...recipe.matchAll(TOP_LEVEL_CONST)]
    .map(([, declared]) => declared ?? "")
    .filter(
      (declared) =>
        new RegExp(`\\b${declared}\\b`).test(before) ||
        new RegExp(
          `^(?:export\\s+)?(?:const|let|var|function|class|type)\\s+${declared}\\b`,
          "m",
        ).test(after),
    );

/**
 * Replace the import of a same-folder style recipe (`./<name>.recipe`) with the
 * recipe's own declarations, without its leading doc comment and its `export`
 * keywords. A recipe imports nothing (`style-recipes.test.ts` in packages/ui
 * checks that), so its text stands alone in the installed file.
 *
 * @param code - component source.
 * @param readRecipe - returns the text of a recipe file, given its file name
 *   (`badge.recipe.ts`) in the component's folder.
 * @returns `code` with the recipe inlined, or `code` unchanged when it does not
 *   import a recipe.
 * @throws when the recipe import is not the component's last import, because
 *   the recipe takes its place; or when a top-level name of the recipe is also
 *   declared or imported by the component.
 */
export const inlineRecipe = (
  code: string,
  readRecipe: (fileName: string) => string,
): string => {
  const match = RECIPE_IMPORT.exec(code);
  if (!match) return code;
  const name = match[1] ?? "";
  const before = code.slice(0, match.index);
  const after = code.slice(match.index + match[0].length);
  if (/^import\s/m.test(after)) {
    throw new Error(
      `The import of ./${name} must be the last import of the component`,
    );
  }
  const recipe = readRecipe(`${name}.ts`)
    .replace(/^\/\*\*[\s\S]*?\*\/\s*/, "")
    .replaceAll(/^export const/gm, "const")
    .trimEnd();
  const clashes = clashingNames(recipe, before, after);
  if (clashes.length > 0) {
    throw new Error(
      `./${name} declares ${clashes.join(", ")}, which the component also declares or imports`,
    );
  }
  return `${before.trimEnd()}\n\n${recipe}\n${after}`;
};
