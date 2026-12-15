import assert from "node:assert/strict";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { definition as badge } from "../../../src/components/atoms/badge/badge.definition.ts";
import { definition as button } from "../../../src/components/atoms/button/button.definition.ts";
import { definition as heading } from "../../../src/components/atoms/heading/heading.definition.ts";
import { buildRendererModel } from "../model.ts";

/** The renderer model of every component a generated target covers. */
export const models = Object.entries({ badge, button, heading }).map(([id, { contract, webRender }]) =>
  buildRendererModel(id, contract, webRender));

/** Every class the Button and Heading recipes can emit, for the stylesheet scan. The Badge's come from its own markup. */
export const recipeClasses = models.filter(({ id }) => id !== "badge").flatMap(({ recipe }) =>
  [recipe.base, ...Object.values(recipe.variants).flatMap(Object.values)]).join(" ");

/** The declarations of the bundled recipe runtime, which a generated package imports as `./recipe-runtime.js`. */
export const recipeRuntimeTypes = `export declare function cn(...classes: (string | undefined)[]): string;
export declare function cva(base: string, recipe: object): (options: object) => string;
export declare function resolveBadgeStyles(props: object): { rootClass: string; dotClass: string | undefined };
`;

/** A JSON value as TypeScript source that is also safe inside an HTML script block. */
export function codeLiteral(value: unknown) {
  const json = JSON.stringify(value);
  assert.ok(json !== undefined, "Expected a JSON value for a generated literal");
  return json.replaceAll("<", "\\u003c").replaceAll(">", "\\u003e").replaceAll("/", "\\u002f")
    .replaceAll("\u2028", "\\u2028").replaceAll("\u2029", "\\u2029");
}

/** A name that is safe to emit as an identifier. */
export function identifier(value: string) {
  assert.match(value, /^[a-z][a-z0-9]*$/i, "Expected a generated identifier");
  return value;
}

/**
 * Write the generated files, or in check mode compare them with the committed copy.
 * Any file in the directory that the generator does not own fails both modes.
 */
export async function emit(
  directory: string,
  files: ReadonlyMap<string, string>,
  header: string,
  label: string,
  check: boolean,
) {
  if (!check) await mkdir(directory, { recursive: true });
  const existing = await readdir(directory);
  assert.deepEqual(existing.filter((file) => !files.has(file)), [], `Unexpected ${label} generated files`);
  for (const [file, source] of files) {
    const path = join(directory, file);
    if (check) assert.equal(await readFile(path, "utf8"), header + source, `${label} generation drift in ${file}`);
    else await writeFile(path, header + source);
  }
}
