import type { ComponentContract, ContractProps, ContractValue } from "@vllnt/ui-core";
import { z } from "zod";

import { badgeRecipe } from "../../src/components/atoms/badge/badge.recipe.ts";
import { headingBase, headingSize } from "../../src/components/atoms/heading/heading.recipe.ts";
import type { DefinitionWebRender } from "../../src/lib/component-definition.ts";

type RendererRecipe = {
  readonly numericVariants?: readonly string[];
  readonly variants: Readonly<Record<string, Readonly<Record<string, string>>>>;
  readonly defaultVariants: Readonly<Record<string, ContractValue>>;
};

const headingRecipe = {
  base: headingBase,
  defaultVariants: {},
  numericVariants: ["size"],
  variants: { size: headingSize },
};

const recipes = new Map<string, typeof badgeRecipe | typeof headingRecipe>([
  ["badge", badgeRecipe],
  ["heading", headingRecipe],
]);

const headingLevels = [1, 2, 3, 4, 5, 6];

const leadingAttributes = z.unknown()
  .refine(
    (attrs) => typeof attrs === "object" && attrs !== null && !Array.isArray(attrs) &&
      Object.keys(attrs).every((key) => key === "aria-hidden" || /^data-[a-z\d-]+$/.test(key)),
    "Expected only data attributes and aria-hidden on the leading decoration.",
  )
  .pipe(z.object({ "aria-hidden": z.literal("true") }).catchall(z.string()));

const webRenderSchema = z.strictObject({
  root: z.union([z.literal("span"), z.strictObject({ headingLevel: z.string() })]),
  content: z.literal("children"),
  leading: z.strictObject({
    when: z.string(),
    tag: z.literal("span"),
    style: z.literal("statusDot"),
    attrs: leadingAttributes,
  }).optional(),
}) satisfies z.ZodType<DefinitionWebRender>;

/** Common props with web restatements taking precedence, as in `ContractPropsFor`. */
export function webContractProps(contract: ComponentContract): ContractProps {
  return { ...contract.props, ...contract.platforms.web?.props };
}

/** Resolve the inputs a web emitter can consume from an opted-in definition. */
export function buildRendererModel(id: string, contract: ComponentContract, input: unknown) {
  const parsed = webRenderSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues.map(({ path, message }) =>
      `${[`${id}: webRender`, ...path].join(".")}: ${message}`,
    ).join("\n"));
  }
  const recipe = recipes.get(id);
  if (!recipe) throw new Error(`${id}: webRender needs a build-time recipe binding.`);
  if (!contract.platforms.web) throw new Error(`${id}: webRender needs a web contract.`);

  const props = webContractProps(contract);
  const { variants: recipeVariants, defaultVariants, numericVariants }: RendererRecipe = recipe;
  const { leading, root } = parsed.data;
  if (leading && (!Object.hasOwn(props, leading.when) || props[leading.when]?.type !== "boolean")) {
    throw new Error(`${id}: webRender.leading.when must name a boolean web contract prop (got "${leading.when}").`);
  }

  const headingLevel = root === "span" ? undefined : root.headingLevel;
  if (headingLevel !== undefined) {
    const property = props[headingLevel];
    const values = property?.values;
    if (!Object.hasOwn(props, headingLevel) || property?.type !== "enum" ||
        values?.length !== headingLevels.length ||
        !headingLevels.every((level) => values.includes(level))) {
      throw new Error(`${id}: webRender.root.headingLevel must name a numeric web contract enum from 1 to 6 (got "${headingLevel}").`);
    }
    if (typeof property.default !== "number" || !headingLevels.includes(property.default)) {
      throw new Error(`${id}: webRender.root.headingLevel needs a numeric contract default from 1 to 6.`);
    }
  }

  for (const [name, property] of Object.entries(props)) {
    if (name === headingLevel) continue;
    if (property.type !== "enum" && property.type !== "boolean") {
      throw new Error(`${id}: web prop "${name}" has unsupported contract type "${property.type}".`);
    }
    const axis = Object.hasOwn(recipeVariants, name) ? recipeVariants[name] : undefined;
    if (!axis) {
      throw new Error(`${id}: web prop "${name}" is missing from the recipe variants.`);
    }
    const keys = Object.keys(axis);
    const variants = numericVariants?.includes(name) ? keys.map(Number) : keys;
    const values = property.type === "boolean" ? ["false", "true"] : property.values ?? [];
    if (variants.length !== values.length || variants.some((value) => !values.includes(value))) {
      throw new Error(`${id}: recipe values for "${name}" must match the web contract (expected ${JSON.stringify(values)}, got ${JSON.stringify(variants)}).`);
    }
    if (property.default !== undefined && property.default !== defaultVariants[name]) {
      throw new Error(`${id}: recipe default for "${name}" must match the declared web contract default.`);
    }
  }
  for (const name of Object.keys(recipeVariants)) {
    if (!Object.hasOwn(props, name)) {
      throw new Error(`${id}: recipe variant "${name}" is missing from the web contract.`);
    }
  }

  return { id, props, recipe, webRender: parsed.data };
}
