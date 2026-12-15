import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { codeLiteral, emit, identifier, models, recipeRuntimeTypes } from "../emit.ts";

const vuePackage = resolve(import.meta.dirname, "../../../../../ui-vue");
export const generated = resolve(vuePackage, "src/generated");
const header = "// Generated from the webRender definitions. Run pnpm renderers generate vue.\n";

type Model = (typeof models)[number];

/** A Vue prop declaration. A union needs Vue's `PropType` idiom, because the runtime type alone is `String` or `Number`. */
function declaration(label: string, prop: Model["props"][string]) {
  if (prop.type === "boolean") {
    assert.ok(prop.default === undefined || prop.default === false, `${label} must default to false`);
    return "{ type: Boolean, default: false }";
  }
  assert.ok(prop.type === "enum" && prop.values?.length, `${label} must be an enum or boolean`);
  const [first] = prop.values;
  assert.ok(prop.values.every((value) => typeof value === typeof first), `${label} must not mix value types`);
  if (typeof first === "number") {
    const accepted = prop.values.flatMap((value) => [value, String(value)]).map(codeLiteral).join(" | ");
    const allowed = codeLiteral(prop.values.map(String));
    return `{ type: [Number, String] as PropType<${accepted}>, validator: (value: unknown) => ${allowed}.includes(String(value)) }`;
  }
  return `{ type: String as PropType<${prop.values.map(codeLiteral).join(" | ")}> }`;
}

function component({ id, props, recipe, webRender }: Model) {
  identifier(id);
  const name = id[0]!.toUpperCase() + id.slice(1);
  const declared = Object.entries(props)
    .filter(([, prop]) => prop.type !== "node")
    .map(([key, prop]) => `    ${identifier(key)}: ${declaration(`${id}.${key}`, prop)},`)
    .join("\n");
  const { root, leading } = webRender;
  const runtime = codeLiteral("./recipe-runtime.js");
  let setup: string;
  let rootType = "HTMLElement";
  let view: string;
  if (root === "span") {
    assert.ok(leading);
    rootType = "HTMLSpanElement";
    setup = `import { resolveBadgeStyles } from ${runtime};`;
    view = `const { rootClass, dotClass } = resolveBadgeStyles({ ...props, className: normalizeClass(attrs.class) });
      const decoration = dotClass === undefined ? [] : [h(${codeLiteral(leading.tag)}, { ...${codeLiteral(leading.attrs)}, class: dotClass })];
      return h(${codeLiteral(root)}, { ...attrs, class: rootClass, ref: root }, [...decoration, ...(slots.default?.() ?? [])]);`;
  } else if ("headingLevel" in root) {
    const level = identifier(root.headingLevel);
    const defaultLevel = codeLiteral(props[level]?.default);
    rootType = "HTMLHeadingElement";
    setup = `import { cn } from ${runtime};
const sizeClasses = ${codeLiteral(recipe.variants.size)};`;
    view = `const className = cn(${codeLiteral(recipe.base)}, sizeClasses[props.size ?? props.${level} ?? ${defaultLevel}], normalizeClass(attrs.class));
      return h(\`h\${props.${level} ?? ${defaultLevel}}\`, { ...attrs, class: className, ref: root }, slots.default?.());`;
  } else {
    const asChild = identifier(root.slot.prop);
    const type = identifier(root.form.type);
    setup = `import { cn, cva } from ${runtime};
import { slotRoot } from ${codeLiteral("./slot.js")};
const styles = cva(${codeLiteral(recipe.base)}, ${codeLiteral({ defaultVariants: recipe.defaultVariants, variants: recipe.variants })});`;
    view = `const { class: userClass, ...forwarded } = attrs;
      const className = normalizeClass(userClass);
      const classes = props.variant === ${codeLiteral(root.unstyled)} ? cn(className) : cn(styles({ size: props.size, variant: props.variant }), className);
      const rootProps = {
        ...forwarded,
        ...(classes ? { class: classes } : {}),
        disabled: props.disabled ? "" : undefined,
        ${type}: props.${type},
      };
      if (props.${asChild}) return slotRoot(slots.default?.(), rootProps, root);
      return h(${codeLiteral(root.tag)}, { ...rootProps, ${type}: props.${type} ?? ${codeLiteral(root.form.defaultType)}, ref: root }, slots.default?.());`;
  }
  return `import { defineComponent, h, normalizeClass, ref, type PropType } from "vue";
${setup}

export const ${name} = defineComponent({
  name: ${codeLiteral(`Vllnt${name}`)},
  inheritAttrs: false,
  props: {
${declared}
  },
  setup(props, { attrs, expose, slots }) {
    const root = ref<${rootType} | null>(null);
    expose({ root });
    return () => {
      ${view}
    };
  },
});
`;
}

/** Every generated file, without the header. */
export async function files() {
  const sources = new Map(models.map((model) => [`${model.id}.ts`, component(model)]));
  sources.set("slot.ts", await readFile(resolve(vuePackage, "src/slot.ts"), "utf8"));
  sources.set("index.ts", models.map(({ id }) => `export * from ${codeLiteral(`./${id}.js`)};`).join("\n") + "\n");
  sources.set("recipe-runtime.d.ts", recipeRuntimeTypes);
  return sources;
}

/** Write the generated sources, or in check mode fail when the committed ones differ. */
export async function generation(check: boolean) {
  await emit(generated, await files(), header, "Vue", check);
}
