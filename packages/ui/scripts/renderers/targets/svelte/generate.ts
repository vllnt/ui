import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { codeLiteral, emit, identifier, models } from "../emit.ts";

const sveltePackage = resolve(import.meta.dirname, "../../../../../ui-svelte");
export const generated = resolve(sveltePackage, "src/generated");
const notice = "Generated from the webRender definitions. Run pnpm renderers generate svelte.";
const runtime = "./recipe-runtime.js";

type Model = (typeof models)[number];

interface Declared {
  name: string;
  type: string;
  /** The destructuring default, with its leading ` = `, or nothing. */
  fallback: string;
}

/** What differs between the components: the element, the imports, and the one line of template. */
interface Parts {
  element: string;
  attributes: string;
  /** Names imported from `svelte/elements`, besides `ClassValue`. */
  elements: string[];
  /** Names imported from the bundled recipe runtime. */
  runtime: string[];
  /** Type aliases the template and the props need. The declarations file exports them. */
  types: string[];
  /** Props the component takes beyond the declared ones, as `name?: type` members. */
  members: string[];
  /** Extra destructured names. */
  bindings: string[];
  /** Statements before the props are read. */
  setup: string[];
  /** Statements after the props are read. */
  derived: string[];
  template: string;
}

function pascal(id: string) {
  return identifier(id)[0]!.toUpperCase() + id.slice(1);
}

/** An attribute name or value from a definition that is safe to write into a Svelte template. */
function plain(value: string, label: string) {
  assert.match(value, /^[a-z0-9 _-]*$/i, `${label} must be plain text in a template`);
  return value;
}

/** A TypeScript type for a prop, and its default as source when it has one. */
function declaration(label: string, prop: Model["props"][string]): Omit<Declared, "name"> {
  if (prop.type === "boolean") {
    assert.ok(prop.default === undefined || prop.default === false, `${label} must default to false`);
    return { type: "boolean", fallback: " = false" };
  }
  assert.ok(prop.type === "enum" && prop.values?.length, `${label} must be an enum or boolean`);
  const [first] = prop.values;
  assert.ok(prop.values.every((value) => typeof value === typeof first), `${label} must not mix value types`);
  const accepted = typeof first === "number" ? prop.values.flatMap((value) => [value, String(value)]) : prop.values;
  return {
    type: accepted.map((value) => codeLiteral(value)).join(" | "),
    fallback: prop.default === undefined ? "" : ` = ${codeLiteral(prop.default)}`,
  };
}

function parts({ id, recipe, webRender: { leading, root } }: Model, declared: Declared[]): Parts {
  const names = declared.map(({ name }) => name);
  if (root === "span") {
    assert.ok(leading);
    const tag = identifier(leading.tag);
    const decoration = Object.entries(leading.attrs)
      .map(([key, value]) => `${plain(key, `${id} decoration attribute`)}="${plain(value, `${id}.${key}`)}"`)
      .join(" ");
    return {
      element: "HTMLSpanElement",
      attributes: "HTMLAttributes<HTMLSpanElement>",
      elements: ["HTMLAttributes"],
      runtime: ["resolveBadgeStyles"],
      types: [],
      members: [],
      bindings: [],
      setup: [],
      derived: [`const styles = $derived(resolveBadgeStyles({ ${[...names, "className"].join(", ")} }));`],
      template: `<${root} {...rest} class={styles.rootClass} bind:this={ref}>{#if styles.dotClass !== undefined}<${tag} ${decoration} class={styles.dotClass}></${tag}>{/if}{@render children?.()}</${root}>`,
    };
  }
  if ("headingLevel" in root) {
    const level = identifier(root.headingLevel);
    return {
      element: "HTMLHeadingElement",
      attributes: "HTMLAttributes<HTMLHeadingElement>",
      elements: ["HTMLAttributes"],
      runtime: ["cn"],
      types: [],
      members: [],
      bindings: [],
      setup: [`const sizeClasses: Record<string, string> = ${codeLiteral(recipe.variants.size)};`],
      derived: [`const classes = $derived(cn(${codeLiteral(recipe.base)}, sizeClasses[size ?? ${level}], className));`],
      template: `<svelte:element this={"h" + ${level}} {...rest} class={classes} bind:this={ref}>{@render children?.()}</svelte:element>`,
    };
  }
  const asChild = identifier(root.slot.prop);
  const type = identifier(root.form.type);
  return {
    element: "HTMLButtonElement",
    attributes: "HTMLButtonAttributes",
    elements: ["HTMLAttributes", "HTMLButtonAttributes"],
    runtime: ["cn", "cva"],
    types: ['type ButtonChildProps = HTMLAttributes<HTMLElement> & { disabled?: "" };'],
    members: ["child?: Snippet<[{ props: ButtonChildProps }]>"],
    bindings: ["child"],
    setup: [`const styles = cva(${codeLiteral(recipe.base)}, ${codeLiteral({ defaultVariants: recipe.defaultVariants, variants: recipe.variants })});`],
    derived: [
      `const classes = $derived(variant === ${codeLiteral(root.unstyled)} ? cn(className) : cn(styles({ size, variant }), className));`,
      `const rootProps = $derived({ ...rest, ...(classes ? { class: classes } : {}), disabled: disabled ? "" : undefined, ${type} });`,
    ],
    template: `{#if ${asChild}}{@render child?.({ props: rootProps })}{:else}<${identifier(root.tag)} {...rootProps} {disabled} ${type}={${type} ?? ${codeLiteral(root.form.defaultType)}} bind:this={ref}>{@render children?.()}</${root.tag}>{/if}`,
  };
}

/** The props type. Its own members replace the same names on the element's attributes. */
function propsType(declared: Declared[], { attributes, element, members }: Parts) {
  const own = [
    ...declared.map(({ name, type }) => `${name}?: ${type}`),
    ...members,
    "children?: Snippet",
    "class?: ClassValue | null",
    `ref?: ${element} | null`,
  ].sort();
  const omitted = own.map((member) => codeLiteral(member.slice(0, member.indexOf("?:"))));
  return `{ ${own.join("; ")} } & Omit<${attributes}, ${omitted.join(" | ")}>`;
}

function describe(model: Model) {
  const { id, props } = model;
  const declared = Object.entries(props)
    .filter(([, prop]) => prop.type !== "node")
    .map(([key, prop]): Declared => ({ name: identifier(key), ...declaration(`${id}.${key}`, prop) }));
  const detail = parts(model, declared);
  return { declared, detail, type: propsType(declared, detail) };
}

function component(model: Model) {
  const { declared, detail, type } = describe(model);
  const names = [
    ...declared.map(({ name, fallback }) => name + fallback),
    ...detail.bindings,
    "children",
    "class: className",
    "ref = $bindable(null)",
  ].sort();
  const script = [
    'import type { Snippet } from "svelte";',
    `import type { ${["ClassValue", ...detail.elements].join(", ")} } from "svelte/elements";`,
    `import { ${detail.runtime.join(", ")} } from "${runtime}";`,
    "",
    ...detail.types,
    `type Props = ${type};`,
    "",
    ...detail.setup,
    `let { ${names.join(", ")}, ...rest }: Props = $props();`,
    ...detail.derived,
  ].map((line) => (line ? `  ${line}` : line)).join("\n");
  return `<!-- ${notice} -->\n<script lang="ts">\n${script}\n</script>\n\n${detail.template}\n`;
}

/** The declarations a TypeScript consumer reads: the props type and the component, as the default export a `.svelte` module has. */
function declarations(model: Model) {
  const { detail, type } = describe(model);
  const name = pascal(model.id);
  return `// ${notice}
import type { Component, Snippet } from "svelte";
import type { ${["ClassValue", ...detail.elements].join(", ")} } from "svelte/elements";

${detail.types.map((alias) => `export ${alias}\n`).join("")}export type ${name}Props = ${type};
declare const ${name}: Component<${name}Props, Record<string, never>, "ref">;
export default ${name};
`;
}

/** Every generated file, header included. */
export async function files() {
  const exports = models.flatMap(({ id }) => [
    `export * from "./${identifier(id)}.js";`,
    `export { default as ${pascal(id)} } from "./${identifier(id)}.js";`,
  ]);
  const components = models.map(({ id }) => `export { default as ${pascal(id)} } from "./${pascal(id)}.svelte";`);
  const mergeProps = 'export { mergeProps } from "./merge-props.js";';
  const sources = new Map<string, string>();
  for (const model of models) {
    sources.set(`${pascal(model.id)}.svelte`, component(model));
    sources.set(`${model.id}.d.ts`, declarations(model));
  }
  sources.set("merge-props.ts", `// ${notice}\n${await readFile(resolve(sveltePackage, "src/merge-props.ts"), "utf8")}`);
  sources.set("index.js", `// ${notice}\n${[...components, mergeProps].join("\n")}\n`);
  sources.set("index.d.ts", `// ${notice}\n${[...exports, mergeProps].join("\n")}\n`);
  return sources;
}

/** Write the generated sources, or in check mode fail when the committed ones differ. */
export async function generation(check: boolean) {
  await emit(generated, await files(), "", "Svelte", check);
}
