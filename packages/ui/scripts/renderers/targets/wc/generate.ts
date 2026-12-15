import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";

import { codeLiteral, emit, identifier, models, recipeRuntimeTypes } from "../emit.ts";

export const generated = resolve(import.meta.dirname, "../../../../../ui-wc/src/generated");
const header = "// Generated from the webRender definitions. Run pnpm renderers generate wc.\n";

function component({ id, props, recipe, webRender }: (typeof models)[number]) {
  identifier(id);
  const name = id[0]!.toUpperCase() + id.slice(1);
  const prefix = "vllnt-";
  const tag = `${prefix}${id}`;
  const declarations: string[] = [];
  const fields: Record<string, unknown> = {};
  for (const [key, prop] of Object.entries(props)) {
    if (prop.type === "node") continue;
    assert.ok(prop.type === "enum" || prop.type === "boolean", `${id}.${key} must reflect an enum or boolean`);
    const type = prop.type === "boolean" ? "boolean" : `${prop.values!.map(codeLiteral).join(" | ")} | undefined`;
    fields[key] = prop.type === "boolean" ? null : prop.values;
    declarations.push(`  ${identifier(key)}: ${type};`);
  }
  const { root, leading } = webRender;
  const runtime = codeLiteral("./recipe-runtime.js");
  let setup: string;
  let view: string;
  let rootType = "HTMLElement";
  if (root === "span") {
    assert.ok(leading);
    rootType = "HTMLSpanElement";
    setup = `import { resolveBadgeStyles } from ${runtime};`;
    view = `tag_: () => ${codeLiteral(root)},
  classes_: (props, className) => {
    const { rootClass, dotClass } = resolveBadgeStyles({ ...props, className });
    return [rootClass, dotClass];
  },
  leading_: ${codeLiteral({ tag_: leading.tag, attrs_: leading.attrs })},`;
  } else if ("headingLevel" in root) {
    const headingLevel = identifier(root.headingLevel);
    const defaultLevel = codeLiteral(props[headingLevel]?.default);
    rootType = "HTMLHeadingElement";
    setup = `import { cn } from ${runtime};
const sizeClasses = ${codeLiteral(recipe.variants.size)};`;
    view = `tag_: (props) => \`h\${props.${headingLevel} ?? ${defaultLevel}}\`,
  classes_: ({ size, ${headingLevel} }, className) => [
    cn(${codeLiteral(recipe.base)}, sizeClasses[size ?? ${headingLevel} ?? ${defaultLevel}], className),
  ],`;
  } else {
    setup = `import { cn, cva } from ${runtime};
const styles = cva(${codeLiteral(recipe.base)}, ${codeLiteral({ defaultVariants: recipe.defaultVariants, variants: recipe.variants })});`;
    view = `tag_: () => ${codeLiteral(root.tag)},
  classes_: ({ size, variant }, className) => [
    variant === ${codeLiteral(root.unstyled)} ? cn(className) : cn(styles({ size, variant }), className),
  ],
  button_: ${codeLiteral({
    slotProp_: root.slot.prop,
    mirror_: root.targets.wc.attributes.mirror,
    defaultType_: root.form.defaultType,
    nestedPrefix_: prefix,
    nestedWarning_: `<${tag} as-child> cannot use another ${prefix}* element as its root. It renders its own <${root.tag}> around it.`,
  })},`;
  }
  return `import { element } from ${codeLiteral("./element.js")};
${setup}

export interface ${name}Properties {
${declarations.join("\n")}
}

export interface ${name}Element extends HTMLElement, ${name}Properties {
  readonly root: ${rootType} | null;
}

declare global {
  interface HTMLElementTagNameMap {
    ${codeLiteral(tag)}: ${name}Element;
  }
}

export const define${name} = element<${name}Properties>(${codeLiteral(tag)}, ${codeLiteral(fields)}, {
  ${view}
});
`;
}

export async function generation(check: boolean) {
  const files = new Map(models.map((model) => [`${model.id}.ts`, component(model)]));
  for (const name of ["element.ts", "root-ownership.ts"]) {
    files.set(name, await readFile(join(import.meta.dirname, name), "utf8"));
  }
  files.set("index.ts", models.map(({ id }) => `export * from ${codeLiteral(`./${id}.js`)};`).join("\n") + "\n");
  files.set("recipe-runtime.d.ts", recipeRuntimeTypes);
  await emit(generated, files, header, "WC", check);
}
