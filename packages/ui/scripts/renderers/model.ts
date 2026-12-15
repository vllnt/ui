import type { ComponentContract, ContractProps, ContractValue } from "@vllnt/ui-core";
import { z } from "zod";

import { badgeRecipe } from "../../src/components/atoms/badge/badge.recipe.ts";
import { buttonInteraction, buttonLayout, buttonRecipe } from "../../src/components/atoms/button/button.recipe.ts";
import { headingBase, headingSize } from "../../src/components/atoms/heading/heading.recipe.ts";
import type { DefinitionWebRender } from "../../src/lib/component-definition.ts";
import { FOCUS_RING } from "../../src/lib/focus-ring.ts";
import { HIT_AREA } from "../../src/lib/hit-area.ts";

type RendererRecipe = {
  readonly base: string;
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

const buttonStyle = {
  ...buttonRecipe,
  base: [HIT_AREA, buttonLayout, FOCUS_RING, buttonInteraction].join(" "),
};

const recipes = new Map<string, typeof badgeRecipe | typeof buttonStyle | typeof headingRecipe>([
  ["badge", badgeRecipe],
  ["button", buttonStyle],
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

const buttonRoot = z.strictObject({
  tag: z.literal("button"),
  slot: z.strictObject({
    attributePrecedence: z.literal("child"),
    prop: z.literal("asChild"),
    targets: z.strictObject({
      wc: z.literal("light-dom-element"),
      vue: z.literal("default-slot-vnode"),
      svelte: z.literal("snippet-with-root-props"),
      solid: z.literal("child-element"),
    }),
  }),
  disabled: z.literal("forward"),
  form: z.strictObject({
    type: z.literal("type"),
    defaultType: z.literal("button"),
    attributes: z.tuple([z.literal("form"), z.literal("name"), z.literal("value")]),
  }),
  keyboard: z.literal("native"),
  targets: z.strictObject({
    solid: z.literal("direct-button"),
    svelte: z.literal("direct-button"),
    vue: z.literal("direct-button"),
    wc: z.strictObject({
      root: z.literal("light-dom-button"),
      host: z.literal("non-interactive"),
      attributes: z.strictObject({
        mirror: z.tuple([
          z.literal("disabled"),
          z.literal("type"),
          z.literal("form"),
          z.literal("name"),
          z.literal("value"),
          z.literal("title"),
          z.literal("popovertarget"),
          z.literal("popovertargetaction"),
          z.literal("commandfor"),
          z.literal("command"),
          z.literal("formaction"),
          z.literal("formmethod"),
          z.literal("formenctype"),
          z.literal("formnovalidate"),
          z.literal("formtarget"),
          z.literal("autofocus"),
          z.literal("aria-label"),
          z.literal("aria-labelledby"),
          z.literal("aria-describedby"),
          z.literal("aria-description"),
          z.literal("aria-pressed"),
          z.literal("aria-expanded"),
          z.literal("aria-haspopup"),
          z.literal("aria-controls"),
          z.literal("aria-current"),
          z.literal("aria-disabled"),
          z.literal("aria-hidden"),
          z.literal("aria-keyshortcuts"),
          z.literal("aria-roledescription"),
          z.literal("aria-details"),
        ]),
        disabled: z.literal("presence"),
        observe: z.literal("observed-attributes"),
        mirroredRemoval: z.literal("clear-mirror"),
      }),
      click: z.strictObject({
        dispatch: z.literal("native-bubble-only"),
        hostClick: z.literal("forward-to-root-once"),
        whenDisabled: z.literal("no-op"),
      }),
    }),
  }),
  unstyled: z.literal("unstyled"),
});

const webRenderSchema = z.strictObject({
  root: z.union([z.literal("span"), z.strictObject({ headingLevel: z.string() }), buttonRoot]),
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

/** Props consumed by the native button and its slot. */
function buttonSemanticProps(id: string, props: ContractProps, root: z.infer<typeof buttonRoot>) {
  const { children, disabled } = props;
  const slot = props[root.slot.prop];
  const type = props[root.form.type];
  if (children?.type !== "node") {
    throw new Error(`${id}: a button root needs a node children prop.`);
  }
  if (slot?.type !== "boolean" || slot.default !== false || disabled?.type !== "boolean" || disabled.default !== false) {
    throw new Error(`${id}: a button root needs boolean asChild and disabled props defaulting to false.`);
  }
  if (type?.type !== "enum" || type.values?.length !== 3 ||
      !["button", "submit", "reset"].every((value) => type.values?.includes(value))) {
    throw new Error(`${id}: a button root needs the button, submit and reset types.`);
  }
  if (type.default !== undefined) {
    throw new Error(`${id}: React omits the button type by default. Set the renderer default in webRender.root.form.`);
  }
  return ["children", root.slot.prop, "disabled", root.form.type];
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

  const headingLevel = root !== "span" && "headingLevel" in root ? root.headingLevel : undefined;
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

  const button = root !== "span" && "tag" in root ? root : undefined;
  const semanticProps = button ? buttonSemanticProps(id, props, button) : [];

  for (const [name, property] of Object.entries(props)) {
    if (name === headingLevel || semanticProps.includes(name)) continue;
    if (property.type !== "enum" && property.type !== "boolean") {
      throw new Error(`${id}: web prop "${name}" has unsupported contract type "${property.type}".`);
    }
    const axis = Object.hasOwn(recipeVariants, name) ? recipeVariants[name] : undefined;
    if (!axis) {
      throw new Error(`${id}: web prop "${name}" is missing from the recipe variants.`);
    }
    const keys = Object.keys(axis);
    if (button && name === "variant") keys.push(button.unstyled);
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
