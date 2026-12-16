import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const recipes = readdirSync(import.meta.dirname, { recursive: true })
  .map(String)
  .filter((file) => file.endsWith(".recipe.ts"))
  .sort();

/**
 * A style recipe (`<name>.recipe.ts`) is plain data that every web renderer
 * reads, and the shadcn registry copies its text into the installed component.
 * Both need it to import nothing.
 */
describe("style recipes", () => {
  it("finds the recipes", () => {
    expect(recipes).toContain(join("atoms", "badge", "badge.recipe.ts"));
    expect(recipes).toContain(join("atoms", "button", "button.recipe.ts"));
    expect(recipes).toContain(join("atoms", "heading", "heading.recipe.ts"));
  });

  it.each(recipes)("%s imports nothing", (file) => {
    const source = readFileSync(join(import.meta.dirname, file), "utf8");

    expect(source).not.toMatch(/^\s*(?:import|export\s[^=]*\bfrom)\b/m);
    expect(source).not.toMatch(/\brequire\(|\bimport\(/);
  });
});
