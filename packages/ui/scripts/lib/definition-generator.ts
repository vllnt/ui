/**
 * The generator that turns one component definition (format: `src/lib/component-definition.ts`)
 * into the component's stories, generated tests and Storybook docs page. It is a normal
 * program: the same definition always gives the same files. Component code stays hand-written.
 *
 * Generated files start with a header naming their definition. Never edit them: change the
 * definition and run `pnpm -F @vllnt/ui definitions:generate`. The test
 * `src/components/component-definitions.test.ts` (run by `test:once`) fails when a generated
 * file differs from what its definition gives.
 *
 * The relative imports end in `.ts` so the scripts also run under plain Node (type stripping).
 */

import { readdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { pathToFileURL } from "node:url";

import type { ComponentContract, ContractProperty, ContractValue } from "@vllnt/ui-core";

import type {
  DefinitionCase,
  DefinitionDocumentation,
  DefinitionPropertyDocumentation,
  DefinitionRowItem,
  DefinitionStory,
  DefinitionWebRender,
} from "../../src/lib/component-definition.ts";
import { buildRendererModel, webContractProps } from "../renderers/model.ts";
import { GENERATED_MARK } from "./generated-mark.ts";

const DEFINITION_SUFFIX = ".definition.ts";

type Args = Readonly<Record<string, ContractValue>>;

/** The shape the generator reads: a definition whose types have been checked by its author's file. */
type LoadedDefinition = {
  readonly args?: Args;
  readonly cases?: readonly DefinitionCase<Args>[];
  readonly contract: ComponentContract;
  readonly docs: DefinitionDocumentation;
  readonly stories: readonly DefinitionStory<Args>[];
  readonly title: string;
  readonly webRender?: DefinitionWebRender;
};

type DefinitionEntry = {
  readonly definition: LoadedDefinition;
  readonly file: string;
  readonly id: string;
  readonly renderer?: ReturnType<typeof buildRendererModel>;
};

/** A generated file: where it goes and what it holds. */
export type GeneratedFile = { readonly content: string; readonly path: string };

/** Every `*.definition.ts` under `componentsDirectory`, sorted. */
function findDefinitionFiles(componentsDirectory: string): string[] {
  const walk = (directory: string): string[] =>
    readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) return walk(path);
      return entry.name.endsWith(DEFINITION_SUFFIX) ? [path] : [];
    });
  return walk(componentsDirectory).sort();
}

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Reject values JSON would drop, transform or execute before making the plain data copy. */
function checkJsonData(value: unknown, path: string, ancestors = new Set<object>()): void {
  if (value === null || typeof value === "string" || typeof value === "boolean") return;
  if (typeof value === "number" && Number.isFinite(value)) return;
  if (typeof value !== "object") {
    throw new Error(`${path}: expected JSON data, got ${typeof value}.`);
  }

  const array = Array.isArray(value);
  const prototype: unknown = Object.getPrototypeOf(value);
  if (prototype !== (array ? Array.prototype : Object.prototype) && prototype !== null) {
    throw new Error(`${path}: expected a plain JSON object or array.`);
  }
  if (ancestors.has(value)) throw new Error(`${path}: circular reference in JSON data.`);

  const keys = Reflect.ownKeys(value).filter((key) => !array || key !== "length");
  if (array && keys.length !== value.length) {
    throw new Error(`${path}: expected a JSON array without holes or extra properties.`);
  }
  ancestors.add(value);
  for (const key of keys) {
    const property = Object.getOwnPropertyDescriptor(value, key);
    if (typeof key !== "string" || !property?.enumerable || !Object.hasOwn(property, "value")) {
      throw new Error(`${path}.${String(key)}: expected an enumerable JSON data property.`);
    }
    if (array && (!/^(0|[1-9]\d*)$/.test(key) || Number(key) >= value.length)) {
      throw new Error(`${path}.${key}: expected a JSON array index.`);
    }
    checkJsonData(property.value, `${path}.${key}`, ancestors);
  }
  ancestors.delete(value);
}

async function loadDefinition(file: string, id: string): Promise<DefinitionEntry> {
  const module: unknown = await import(pathToFileURL(file).href);
  const data = isRecord(module) ? module.definition : undefined;
  if (!isRecord(data)) throw new Error(`${file} must export \`definition\`.`);
  checkJsonData(data, id);
  const definition: LoadedDefinition = JSON.parse(JSON.stringify(data));
  const renderer = definition.webRender === undefined
    ? undefined
    : buildRendererModel(id, definition.contract, definition.webRender);
  const problems = checkDefinition(definition, id);
  if (problems.length > 0) throw new Error(problems.join("\n"));
  return { definition, file, id, renderer };
}

/** Discover and validate the entire input set before generation can write any files. */
export async function loadDefinitions(componentsDirectory: string): Promise<DefinitionEntry[]> {
  const filesById = new Map<string, string>();
  for (const file of findDefinitionFiles(componentsDirectory)) {
    const id = basename(file, DEFINITION_SUFFIX);
    const previous = filesById.get(id);
    if (previous !== undefined) {
      throw new Error(`Duplicate component definition id "${id}": ${previous} and ${file}.`);
    }
    filesById.set(id, file);
  }
  return Promise.all([...filesById].map(([id, file]) => loadDefinition(file, id)));
}

/** Problems that the definition's types cannot catch, as sentences. */
function checkDefinition(definition: LoadedDefinition, id: string): string[] {
  const { contract, docs, stories } = definition;
  const props = webContractProps(contract);
  const storyNames = new Set(stories.map((story) => story.name));
  const problems: string[] = [];
  if (storyNames.size !== stories.length) problems.push(`${id}: story names must be unique.`);
  for (const story of stories) {
    if (!/^[A-Z][A-Za-z\d]*$/.test(story.name)) {
      problems.push(`${id}: story "${story.name}" must be a PascalCase export name.`);
    }
  }
  const storyReferences = [
    ...docs.usage.map((usage) => usage.story),
    ...docs.props.flatMap((section) => section.stories ?? []),
  ];
  for (const name of storyReferences) {
    if (!storyNames.has(name)) problems.push(`${id}: docs show story "${name}", which is not defined.`);
  }
  for (const section of docs.props) {
    const property = props[section.prop];
    if (!property) {
      problems.push(`${id}: docs explain prop "${section.prop}", which is not in the contract.`);
      continue;
    }
    const values = (property.values ?? []).map(String);
    for (const value of Object.keys(section.values ?? {})) {
      if (!values.includes(value)) {
        problems.push(`${id}: docs describe ${section.prop}="${value}", which is not a contract value.`);
      }
    }
    if (section.order && [...section.order].sort().join("\n") !== [...values].sort().join("\n")) {
      problems.push(`${id}: docs order for ${section.prop} must list each contract value once.`);
    }
    if (section.default !== undefined && (property.default !== undefined || !values.includes(section.default))) {
      problems.push(
        `${id}: docs default for ${section.prop} must be a contract value, on a prop whose contract has no default.`,
      );
    }
  }
  return problems;
}

/* ------------------------------------------------------------------ rendering helpers */

function header(id: string, comment: (text: string) => string): string {
  return comment(
    `${GENERATED_MARK} ${id}${DEFINITION_SUFFIX} by scripts/generate-definitions.ts. ` +
      "Do not edit: change the definition, then run `pnpm -F @vllnt/ui definitions:generate`.",
  );
}

const isIdentifier = (key: string): boolean => /^[A-Za-z_$][\w$]*$/.test(key);

/** `{ dot: true, tone: "success" }`, keys in the order given. */
function objectLiteral(args: Args): string {
  const entries = Object.entries(args).map(
    ([key, value]) => `${isIdentifier(key) ? key : JSON.stringify(key)}: ${JSON.stringify(value)}`,
  );
  return entries.length === 0 ? "{}" : `{ ${entries.join(", ")} }`;
}

/** JSX attributes for `args` (children excluded): `dot tone="success"`. */
function jsxAttributes(args: Args): string {
  return Object.entries(args)
    .filter(([key]) => key !== "children")
    .map(([key, value]) => {
      if (value === true) return key;
      return typeof value === "string" ? `${key}=${JSON.stringify(value)}` : `${key}={${JSON.stringify(value)}}`;
    })
    .join(" ");
}

/** JSX children text, as plain text when that is safe, else as a string expression. */
function jsxText(children: ContractValue): string {
  const text = String(children);
  return /^[\w .,'-]+$/.test(text) && text.trim() === text ? text : `{${JSON.stringify(children)}}`;
}

function jsxElement(name: string, attributes: string, children: ContractValue | undefined): string {
  const open = [name, attributes].filter(Boolean).join(" ");
  return children === undefined ? `<${open} />` : `<${open}>${jsxText(children)}</${name}>`;
}

/* ------------------------------------------------------------------ stories */

function slotProp(definition: LoadedDefinition): string | undefined {
  const root = definition.webRender?.root;
  return typeof root === "object" && "slot" in root ? root.slot.prop : undefined;
}

function argTypes(props: Readonly<Record<string, ContractProperty>>, slot: string | undefined): string[] {
  return Object.keys(props)
    .sort()
    .flatMap((name) => {
      if (name === slot) return [`    ${name}: { control: false },`];
      const property = props[name];
      if (property?.type === "boolean") return [`    ${name}: { control: "boolean" },`];
      if (property?.type !== "enum") return [];
      return [
        `    ${name}: {`,
        `      control: "select",`,
        `      options: [${(property.values ?? []).map((value) => JSON.stringify(value)).join(", ")}],`,
        `    },`,
      ];
    });
}

function rowItem(component: string, item: DefinitionRowItem<Args>): string[] {
  const attributes = ["{...arguments_}", jsxAttributes(item.args)].filter(Boolean).join(" ");
  const children = item.args.children;
  if (item.sentence) {
    const [before, after] = item.sentence;
    return [
      `      <p className="text-sm">`,
      `        {${JSON.stringify(before)}}`,
      `        ${jsxElement(component, attributes, children)}`,
      `        {${JSON.stringify(after)}}`,
      `      </p>`,
    ];
  }
  if (children === undefined) return [`      <${component} ${attributes} />`];
  return [`      <${component} ${attributes}>`, `        ${jsxText(children)}`, `      </${component}>`];
}

function renderStory(component: string, story: DefinitionStory<Args>): string {
  const args = story.args ? objectLiteral(story.args) : undefined;
  if (!story.row) {
    return args === undefined
      ? `export const ${story.name}: Story = {};`
      : `export const ${story.name}: Story = { args: ${args} };`;
  }
  const layout = story.rowLayout === "stack" ? "space-y-2" : "flex flex-wrap items-center gap-2";
  return [
    `export const ${story.name}: Story = {`,
    ...(args === undefined ? [] : [`  args: ${args},`]),
    `  render: (arguments_) => (`,
    `    <div className="${layout}">`,
    ...story.row.flatMap((item) => rowItem(component, item)),
    `    </div>`,
    `  ),`,
    `};`,
  ].join("\n");
}

function renderStories(id: string, definition: LoadedDefinition): string {
  const { contract } = definition;
  const component = contract.name;
  const props = webContractProps(contract);
  const metaArgs = Object.entries(definition.args ?? {}).map(
    ([key, value]) => `    ${key}: ${JSON.stringify(value)},`,
  );
  return [
    header(id, (text) => `// ${text}`),
    `import type { Meta, StoryObj } from "@storybook/react-vite";`,
    ``,
    `import { ${component} } from "./${id}";`,
    ``,
    `const meta = {`,
    ...(metaArgs.length > 0 ? [`  args: {`, ...metaArgs, `  },`] : []),
    `  argTypes: {`,
    ...argTypes(props, slotProp(definition)),
    `  },`,
    `  component: ${component},`,
    `  title: ${JSON.stringify(definition.title)},`,
    `} satisfies Meta<typeof ${component}>;`,
    ``,
    `export default meta;`,
    `type Story = StoryObj<typeof meta>;`,
    ``,
    definition.stories.map((story) => renderStory(component, story)).join("\n\n"),
    ``,
  ].join("\n");
}

/* ------------------------------------------------------------------ tests */

function caseElement(component: string, args: Args, fallbackChildren: string | undefined): string {
  return jsxElement(component, jsxAttributes(args), args.children ?? fallbackChildren);
}

function renderCase(component: string, testCase: DefinitionCase<Args>, children: string | undefined): string[] {
  const { classes, contains, withoutClasses, withoutSelectors } = testCase.expect;
  const list = (values: readonly string[]): string => values.map((value) => JSON.stringify(value)).join(", ");
  return [
    `  it(${JSON.stringify(testCase.name)}, () => {`,
    `    const root = renderRoot(${caseElement(component, testCase.args, children)});`,
    ...(classes ? [`    expect(root).toHaveClass(${list(classes)});`] : []),
    ...(withoutClasses ?? []).map((name) => `    expect(root).not.toHaveClass(${JSON.stringify(name)});`),
    ...(contains ?? []).map((selector) => `    expect(root.querySelector(${JSON.stringify(selector)})).not.toBeNull();`),
    ...(withoutSelectors ?? []).map(
      (selector) => `    expect(root.querySelector(${JSON.stringify(selector)})).toBeNull();`,
    ),
    `  });`,
  ];
}

function renderTests(id: string, definition: LoadedDefinition): string {
  const { contract } = definition;
  const component = contract.name;
  const children = definition.args?.children;
  const childrenText = typeof children === "string" ? children : undefined;
  const props = webContractProps(contract);
  const slot = slotProp(definition);
  const valueCases = Object.keys(props)
    .sort()
    .flatMap((name) => {
      const property = props[name];
      const values: readonly ContractValue[] =
        property?.type === "enum" ? (property.values ?? []) : property?.type === "boolean" ? [true, false] : [];
      // A text-only generated case cannot supply the element required by the slot.
      return values.filter((value) => name !== slot || value !== true).map(
        (value) =>
          `    [${JSON.stringify(`${name}=${JSON.stringify(value)}`)}, ${caseElement(component, { [name]: value }, childrenText)}],`,
      );
    });
  const cases = definition.cases ?? [];
  return [
    header(id, (text) => `// ${text}`),
    `import { composeStories } from "@storybook/react-vite";`,
    `import { render } from "@testing-library/react";`,
    `import { describe, expect, it } from "vitest";`,
    ``,
    `import { ${component} } from "./${id}";`,
    `import * as stories from "./${id}.stories";`,
    ``,
    `function renderRoot(element: React.ReactElement): HTMLElement {`,
    `  const root = render(element).container.firstElementChild;`,
    `  if (!(root instanceof HTMLElement)) {`,
    `    throw new TypeError(${JSON.stringify(`${component} did not render an element`)});`,
    `  }`,
    `  return root;`,
    `}`,
    ``,
    `describe(${JSON.stringify(`${component} (${id}${DEFINITION_SUFFIX})`)}, () => {`,
    `  it.each(Object.entries(composeStories(stories)))(`,
    `    "story %s renders",`,
    `    (_name, Story) => {`,
    `      const { container } = render(<Story />);`,
    `      expect(container.firstElementChild).toBeVisible();`,
    `    },`,
    `  );`,
    ...(valueCases.length > 0
      ? [
          ``,
          `  it.each([`,
          ...valueCases,
          `  ] as const)("renders with every contract value: %s", (_label, element) => {`,
          `    expect(renderRoot(element)).toBeVisible();`,
          `  });`,
        ]
      : []),
    ...cases.flatMap((testCase) => [``, ...renderCase(component, testCase, childrenText)]),
    `});`,
    ``,
  ].join("\n");
}

/* ------------------------------------------------------------------ docs */

/** Escapes MDX syntax (`{`, `}`, `<`) outside inline code spans. */
function mdxText(text: string): string {
  return text
    .split(/(`[^`]*`)/)
    .map((part, index) => (index % 2 === 1 ? part : part.replaceAll(/[{}<]/g, (character) => `\\${character}`)))
    .join("");
}

const tableCell = (text: string): string => mdxText(text).replaceAll("|", "\\|");

function typeCell(property: ContractProperty): string {
  if (property.type === "enum") {
    return `\`${(property.values ?? []).map((value) => JSON.stringify(value)).join(" \\| ")}\``;
  }
  const names: Record<string, string> = { node: "ReactNode", style: "CSSProperties", text: "string \\| number" };
  return `\`${names[property.type] ?? property.type}\``;
}

/** The contract default, else the default the docs give for a prop whose contract has none. */
const defaultCell = (property: ContractProperty, documented: string | undefined): string => {
  const value = property.default ?? documented;
  return value === undefined ? "-" : `\`${JSON.stringify(value)}\``;
};

function canvas(story: string): string {
  return `<Canvas of={Stories.${story}} sourceState="shown" />`;
}

function propertySection(section: DefinitionPropertyDocumentation, property: ContractProperty): string[] {
  const lines = [`### ${section.prop}`, ``];
  if (property.type === "enum") {
    const columns: [string, (value: number | string) => string][] = [["Value", (value) => `\`${value}\``]];
    const defaultValue = property.default ?? section.default;
    if (defaultValue !== undefined) {
      columns.push(["Default", (value) => (String(defaultValue) === String(value) ? "Yes" : "-")]);
    }
    const { values } = section;
    if (values !== undefined) {
      columns.push(["What it does", (value) => tableCell(values[String(value)] ?? "-")]);
    }
    lines.push(
      `| ${columns.map(([title]) => title).join(" | ")} |`,
      `| ${columns.map(([title]) => "-".repeat(title.length)).join(" | ")} |`,
      ...(section.order ?? property.values ?? []).map(
        (value) => `| ${columns.map(([, cell]) => cell(value)).join(" | ")} |`,
      ),
      ``,
    );
  }
  for (const paragraph of section.text ?? []) lines.push(mdxText(paragraph), ``);
  for (const story of section.stories ?? []) lines.push(canvas(story), ``);
  return lines;
}

function renderDocs(id: string, definition: LoadedDefinition): string {
  const { contract, docs } = definition;
  const component = contract.name;
  const web = contract.platforms.web;
  const props = webContractProps(contract);
  const apiRows = Object.keys(props)
    .sort()
    .flatMap((name) => {
      const property = props[name];
      if (!property) return [];
      const required = property.required === true ? "Yes" : "No";
      return [
        `| \`${name}\` | ${typeCell(property)} | ${required} | ${defaultCell(property, docs.props.find((section) => section.prop === name)?.default)} | ${tableCell(property.description)} |`,
      ];
    });
  const lines = [
    header(id, (text) => `{/* ${text} */}`),
    `import { Meta, Primary, Controls, Canvas } from '@storybook/addon-docs/blocks'`,
    `import * as Stories from './${id}.stories'`,
    ``,
    `<Meta of={Stories} />`,
    ``,
    `# ${component}`,
    ``,
    mdxText(contract.description),
    ``,
    `<Primary />`,
    ``,
    `## Installation`,
    ``,
    "```bash",
    `pnpm dlx shadcn@latest add https://ui.vllnt.com/r/${id}.json`,
    "```",
    ``,
    `## Import`,
    ``,
    "```tsx",
    `import { ${component} } from '@vllnt/ui'`,
    "```",
    ``,
    `## Usage`,
    ``,
    ...docs.usage.flatMap((usage) => [
      ...(usage.text === undefined ? [] : [mdxText(usage.text), ``]),
      "```tsx",
      usage.code,
      "```",
      ``,
      canvas(usage.story),
      ``,
    ]),
    `## API Reference`,
    ``,
    `<Controls />`,
    ``,
    `{/* api-table:start */}`,
    ``,
    `| Prop | Type | Required | Default | Description |`,
    `| ---- | ---- | -------- | ------- | ----------- |`,
    ...apiRows,
    ...(web?.inherits === undefined ? [] : [``, `Also accepts ${mdxText(web.inherits)}.`]),
    ``,
    `{/* api-table:end */}`,
    ``,
  ];
  if (docs.props.length > 0) {
    lines.push(`## Variants`, ``);
    for (const section of docs.props) {
      const property = props[section.prop];
      if (property) lines.push(...propertySection(section, property));
    }
  }
  for (const section of docs.sections ?? []) {
    lines.push(`## ${section.heading}`, ``, ...section.text.flatMap((paragraph) => [mdxText(paragraph), ``]));
  }
  return `${lines.join("\n").trimEnd()}\n`;
}

/* ------------------------------------------------------------------ entry point */

/**
 * The files one definition generates, next to it: `<id>.stories.tsx`, `<id>.generated.test.tsx`
 * and `<id>.mdx`.
 */
export function generateFromDefinition({ definition, file, id }: DefinitionEntry): GeneratedFile[] {
  const directory = dirname(file);
  return [
    { content: renderStories(id, definition), path: join(directory, `${id}.stories.tsx`) },
    { content: renderTests(id, definition), path: join(directory, `${id}.generated.test.tsx`) },
    { content: renderDocs(id, definition), path: join(directory, `${id}.mdx`) },
  ];
}
