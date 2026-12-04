import { describe, expect, it } from "vitest";

import { inlineRecipe } from "./inline-recipe";

const RECIPE = `/**
 * Chip's style recipe.
 */

const filled = "bg-primary";

export const chipRecipe = {
  base: "inline-flex",
  variants: { tone: { solid: filled } },
};
`;

const read = (fileName: string): string => {
  if (fileName !== "chip.recipe.ts") throw new Error(`unexpected ${fileName}`);
  return RECIPE;
};

describe("inlineRecipe", () => {
  it("replaces the last import with the recipe's declarations", () => {
    const code = [
      'import { cn } from "@vllnt/ui";',
      "",
      'import { chipRecipe } from "./chip.recipe";',
      "",
      "const chipVariants = cva(chipRecipe.base, chipRecipe);",
      "",
    ].join("\n");

    expect(inlineRecipe(code, read)).toBe(
      [
        'import { cn } from "@vllnt/ui";',
        "",
        'const filled = "bg-primary";',
        "",
        "const chipRecipe = {",
        '  base: "inline-flex",',
        "  variants: { tone: { solid: filled } },",
        "};",
        "",
        "const chipVariants = cva(chipRecipe.base, chipRecipe);",
        "",
      ].join("\n"),
    );
  });

  it("throws when the recipe import is not the last import", () => {
    const code = [
      'import { chipRecipe } from "./chip.recipe";',
      'import { cn } from "@vllnt/ui";',
      "",
      "const chipVariants = cva(chipRecipe.base, chipRecipe);",
    ].join("\n");

    expect(() => inlineRecipe(code, read)).toThrow(
      "The import of ./chip.recipe must be the last import of the component",
    );
  });

  it("throws when the component declares a name the recipe declares", () => {
    const code = [
      'import { chipRecipe } from "./chip.recipe";',
      "",
      'const filled = "bg-secondary";',
    ].join("\n");

    expect(() => inlineRecipe(code, read)).toThrow(
      "./chip.recipe declares filled, which the component also declares or imports",
    );
  });

  it("throws when the component imports a name the recipe declares", () => {
    const code = [
      'import { filled } from "@vllnt/ui";',
      'import { chipRecipe } from "./chip.recipe";',
    ].join("\n");

    expect(() => inlineRecipe(code, read)).toThrow("declares filled");
  });

  it("returns the code unchanged when it imports no recipe", () => {
    const code = [
      'import { cn } from "@vllnt/ui";',
      'import { helper } from "./chip-helper";',
      "",
      "export const Chip = () => null;",
      "",
    ].join("\n");

    expect(inlineRecipe(code, read)).toBe(code);
  });
});
