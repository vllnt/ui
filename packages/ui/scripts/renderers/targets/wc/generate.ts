import assert from "node:assert/strict";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

import { definition as badge } from "../../../../src/components/atoms/badge/badge.definition.ts";
import { definition as button } from "../../../../src/components/atoms/button/button.definition.ts";
import { definition as heading } from "../../../../src/components/atoms/heading/heading.definition.ts";
import { buildRendererModel } from "../../model.ts";

export const models = Object.entries({ badge, button, heading }).map(([id, { contract, webRender }]) =>
  buildRendererModel(id, contract, webRender));
export const generated = resolve(import.meta.dirname, "../../../../../ui-wc/src/generated");
const header = "// Generated from the webRender definitions. Run pnpm renderers generate wc.\n";

function component({ id, props, recipe, webRender }: (typeof models)[number]) {
  const name = id[0]!.toUpperCase() + id.slice(1);
  const tag = `vllnt-${id}`;
  const declarations: string[] = [];
  const fields: Record<string, unknown> = {};
  for (const [key, prop] of Object.entries(props)) {
    if (prop.type === "node") continue;
    assert.ok(prop.type === "enum" || prop.type === "boolean", `${id}.${key} must reflect an enum or boolean`);
    const encode = (value: unknown) => JSON.stringify(value);
    const type = prop.type === "boolean" ? "boolean" : `${prop.values!.map(encode).join(" | ")} | undefined`;
    fields[key] = prop.type === "boolean" ? null : prop.values;
    declarations.push(`  ${key}: ${type};`);
  }
  const { root, leading } = webRender;
  let setup: string;
  let view: string;
  let rootType = "HTMLElement";
  if (root === "span") {
    assert.ok(leading);
    rootType = "HTMLSpanElement";
    setup = 'import { resolveBadgeStyles } from "./recipe-runtime.js";';
    view = `tag: () => ${JSON.stringify(root)},
  classes: (props, className) => resolveBadgeStyles({ ...props, className }),
  leading: ${JSON.stringify({ tag: leading.tag, attrs: leading.attrs })},`;
  } else if ("headingLevel" in root) {
    const { headingLevel } = root;
    rootType = "HTMLHeadingElement";
    setup = `import { cn } from "./recipe-runtime.js";
const sizeClasses = ${JSON.stringify(recipe.variants.size)};`;
    view = `tag: (props) => \`h\${props.${headingLevel} ?? ${props[headingLevel]?.default}}\`,
  classes: ({ size, ${headingLevel} }, className) => ({
    rootClass: cn(${JSON.stringify(recipe.base)}, sizeClasses[size ?? ${headingLevel} ?? ${props[headingLevel]?.default}], className),
  }),`;
  } else {
    setup = `import { cn, cva } from "./recipe-runtime.js";
const styles = cva(${JSON.stringify(recipe.base)}, ${JSON.stringify({ defaultVariants: recipe.defaultVariants, variants: recipe.variants })});`;
    view = `tag: () => ${JSON.stringify(root.tag)},
  classes: ({ size, variant }, className) => ({
    rootClass: variant === ${JSON.stringify(root.unstyled)} ? cn(className) : cn(styles({ size, variant }), className),
  }),
  button: ${JSON.stringify({ slot: root.slot.prop, mirror: root.targets.wc.attributes.mirror, defaultType: root.form.defaultType })},`;
  }
  return `import { element } from "./element.js";
${setup}

export interface ${name}Properties {
${declarations.join("\n")}
}

export interface ${name}Element extends HTMLElement, ${name}Properties {
  readonly root: ${rootType} | null;
}

declare global {
  interface HTMLElementTagNameMap {
    "${tag}": ${name}Element;
  }
}

export const define${name} = element<${name}Properties>("${tag}", ${JSON.stringify(fields)}, {
  ${view}
});
`;
}

export async function generation(check: boolean) {
  const files = new Map(models.map((model) => [`${model.id}.ts`, component(model)]));
  files.set("element.ts", await readFile(join(import.meta.dirname, "element.ts"), "utf8"));
  files.set("index.ts", models.map(({ id }) => `export * from "./${id}.js";`).join("\n") + "\n");
  files.set("recipe-runtime.d.ts", `export declare function cn(...classes: (string | undefined)[]): string;
export declare function cva(base: string, recipe: object): (options: object) => string;
export declare function resolveBadgeStyles(props: object): { rootClass: string; dotClass: string | undefined };
`);
  if (!check) await mkdir(generated, { recursive: true });
  const existing = await readdir(generated);
  assert.deepEqual(existing.filter((file) => !files.has(file)), [], "Unexpected WC generated files");
  for (const [file, source] of files) {
    const path = join(generated, file);
    if (check) assert.equal(await readFile(path, "utf8"), header + source, `WC generation drift in ${file}`);
    else await writeFile(path, header + source);
  }
}
