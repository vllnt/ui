import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { codeLiteral, emit, identifier, models, recipeRuntimeTypes } from "../emit.ts";

const solidPackage = resolve(import.meta.dirname, "../../../../../ui-solid");
export const generated = resolve(solidPackage, "src/generated");
const header = "// Generated from the webRender definitions. Run pnpm renderers generate solid.\n";

type Model = (typeof models)[number];

interface Declared {
  name: string;
  /** The TypeScript type of the prop. */
  type: string;
}

/** What differs between the components: the element, the imports, and the body of the function. */
interface Parts {
  attributes: string;
  /** Names imported from `solid-js`, besides `createComponent`, `mergeProps`, `splitProps` and `JSX`. */
  solid: string[];
  /** Names imported from the bundled recipe runtime. */
  runtime: string[];
  /** Module-level statements before the component. */
  setup: string[];
  /** Props the component takes beyond the declared ones, as `name?: type` members. */
  members: string[];
  /** Statements of the function, after the props are split. */
  body: string[];
  /** The `return` of the function. */
  result: string;
}

function pascal(id: string) {
  return identifier(id)[0]!.toUpperCase() + id.slice(1);
}

/** A TypeScript type for a prop. Numbers are also accepted as the strings a template writes. */
function declaration(label: string, prop: Model["props"][string]): Omit<Declared, "name"> {
  if (prop.type === "boolean") {
    assert.ok(prop.default === undefined || prop.default === false, `${label} must default to false`);
    return { type: "boolean" };
  }
  assert.ok(prop.type === "enum" && prop.values?.length, `${label} must be an enum or boolean`);
  const [first] = prop.values;
  assert.ok(prop.values.every((value) => typeof value === typeof first), `${label} must not mix value types`);
  const accepted = typeof first === "number" ? prop.values.flatMap((value) => [value, String(value)]) : prop.values;
  return { type: accepted.map((value) => codeLiteral(value)).join(" | ") };
}

function parts({ id, props, recipe, webRender: { leading, root } }: Model, declared: Declared[]): Parts {
  if (root === "span") {
    assert.ok(leading);
    const names = declared.map(({ name }) => name);
    return {
      attributes: "JSX.HTMLAttributes<HTMLSpanElement>",
      solid: ["children", "createMemo"],
      runtime: ["resolveBadgeStyles"],
      setup: [],
      members: [],
      body: [
        `const styles = createMemo(() => resolveBadgeStyles({ ${[...names.map((name) => `${name}: local.${name}`), "className: local.class"].join(", ")} }));`,
        "const hasDot = createMemo(() => styles().dotClass !== undefined);",
        "const content = children(() => local.children);",
        `const dot = createMemo(() => hasDot() ? createComponent(Dynamic, mergeProps(${codeLiteral(leading.attrs)}, { component: ${codeLiteral(leading.tag)}, get class() { return styles().dotClass; } })) : undefined);`,
      ],
      result: `createComponent(Dynamic, mergeProps(others, { component: ${codeLiteral(root)}, get class() { return styles().rootClass; }, get children() { return [dot, content]; } }))`,
    };
  }
  if ("headingLevel" in root) {
    const level = identifier(root.headingLevel);
    const fallback = codeLiteral(props[level]?.default);
    return {
      attributes: "JSX.HTMLAttributes<HTMLHeadingElement>",
      solid: [],
      runtime: ["cn"],
      setup: [`const sizeClasses: Record<string, string> = ${codeLiteral(recipe.variants.size)};`],
      members: [],
      body: [],
      result: `createComponent(Dynamic, mergeProps(others, { get component() { return \`h\${local.${level} ?? ${fallback}}\`; }, get class() { return cn(${codeLiteral(recipe.base)}, sizeClasses[local.size ?? local.${level} ?? ${fallback}], local.class); }, get children() { return local.children; } }))`,
    };
  }
  const asChild = identifier(root.slot.prop);
  const type = identifier(root.form.type);
  return {
    attributes: "JSX.ButtonHTMLAttributes<HTMLButtonElement>",
    solid: [],
    runtime: ["cn", "cva"],
    setup: [
      `const styles = cva(${codeLiteral(recipe.base)}, ${codeLiteral({ defaultVariants: recipe.defaultVariants, variants: recipe.variants })});`,
    ],
    members: [],
    body: [
      "const root = mergeProps(others, {",
      `  get class() { return (local.variant === ${codeLiteral(root.unstyled)} ? cn(local.class) : cn(styles({ size: local.size, variant: local.variant }), local.class)) || undefined; },`,
      "  get disabled() { return local.disabled || undefined; },",
      "});",
      `const link = mergeProps(root, { get disabled() { return local.disabled ? "" : undefined; }, get ${type}() { return local.${type}; } });`,
      `const button = mergeProps(root, { get ${type}() { return local.${type} ?? ${codeLiteral(root.form.defaultType)}; }, get children() { return local.children; } });`,
      "const slot = () => slotRoot(() => local.children, link);",
    ],
    result: `createComponent(Dynamic, mergeProps(button, { get component() { return local.${asChild} ? slot : ${codeLiteral(root.tag)}; } }))`,
  };
}

/** The props type. Its own members replace the same names on the element's attributes. */
function propsType(declared: Declared[], { attributes, members }: Parts) {
  const own = [...declared.map(({ name, type }) => `${name}?: ${type}`), ...members].sort();
  const omitted = own.map((member) => codeLiteral(member.slice(0, member.indexOf("?:"))));
  return `Omit<${attributes}, ${omitted.join(" | ")}> & { ${own.join("; ")} }`;
}

function component(model: Model) {
  const { id, props } = model;
  const name = pascal(id);
  const declared = Object.entries(props)
    .filter(([, prop]) => prop.type !== "node")
    .map(([key, prop]): Declared => ({ name: identifier(key), ...declaration(`${id}.${key}`, prop) }));
  const detail = parts(model, declared);
  const split = [...declared.map(({ name: key }) => key), "children", "class"].sort();
  const button = id === "button";
  const imports = [
    `import { ${["createComponent", ...detail.solid, "mergeProps", "splitProps", "type JSX"].sort((a, b) => a.replace("type ", "").localeCompare(b.replace("type ", ""))).join(", ")} } from "solid-js";`,
    'import { Dynamic } from "solid-js/web";',
    `import { ${detail.runtime.join(", ")} } from ${codeLiteral("./recipe-runtime.js")};`,
    ...(button ? [`import { slotRoot } from ${codeLiteral("./slot.js")};`] : []),
  ];
  return [
    ...imports,
    ...detail.setup,
    "",
    `/** The props of the ${name}: its own, and the attributes of the element it renders. */`,
    `export type ${name}Props = ${propsType(declared, detail)};`,
    "",
    `/** The ${name} component. */`,
    `export function ${name}(props: ${name}Props): JSX.Element {`,
    `  const [local, others] = splitProps(props, ${codeLiteral(split)});`,
    ...detail.body.map((line) => `  ${line}`),
    `  return ${detail.result};`,
    "}",
    "",
  ].join("\n");
}

/** Every generated file, without the header. */
export async function files() {
  const sources = new Map(models.map((model) => [`${model.id}.ts`, component(model)]));
  sources.set("slot.ts", await readFile(resolve(solidPackage, "src/slot.ts"), "utf8"));
  sources.set("index.ts", models.map(({ id }) => `export * from ${codeLiteral(`./${id}.js`)};`).join("\n") + "\n");
  sources.set("recipe-runtime.d.ts", recipeRuntimeTypes);
  return sources;
}

/** Write the generated sources, or in check mode fail when the committed ones differ. */
export async function generation(check: boolean) {
  await emit(generated, await files(), header, "Solid", check);
}
