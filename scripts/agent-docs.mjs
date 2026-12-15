#!/usr/bin/env node
// Writes the Markdown docs an AI agent reads from node_modules/@vllnt/<package>/.
//
//   node scripts/agent-docs.mjs write <ui|ui-core|ui-native>   (the package's prepack)
//   node scripts/agent-docs.mjs clean <ui|ui-core|ui-native>   (the package's postpack)
//
// Every publish path packs with `pnpm pack`, which runs prepack and postpack, so the
// docs land in the tarball without touching `build` (the JavaScript bundles stay the
// same). The written files are gitignored and removed again after packing.
//
// Sources are the package's own files only: the Storybook docs pages next to each
// component (`src/components/<level>/<name>/*.mdx`, which the Storybook site renders
// too) and the barrel (`src/components/index.ts`). A package with `componentDocs`
// gets `docs/llms.txt` (conventions and one link per component) and one page per
// exported component in `docs/components/<name>.md`, where `<name>` is also the
// `@vllnt/<package>/<name>` subpath. Any package can reuse it by adding the same
// fields to its entry in PACKAGES.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ECOSYSTEM =
  "- [vllnt oss](https://oss.vllnt.com/llms.txt): every public @vllnt package, with what each one is for";

/** Sections of a Storybook docs page that make no sense in the package: site install, design-tool mapping, its own dependencies. */
const DROPPED_SECTIONS = ["Dependencies", "Installation", "Penpot mapping"];

/** Links into the repository or the site point at the latest code, not the installed version. */
const LATEST_ONLY_LINK = /\[([^\]]*)\]\((?:https:\/\/github\.com\/vllnt\/ui|https:\/\/ui\.vllnt\.com)[^)]*\)/g;

const LEVELS = ["atoms", "molecules", "organisms", "templates"];

/** Per package: files copied in (repo path -> package path) and the llms.txt header. */
export const PACKAGES = {
  ui: {
    barrel: "src/components/index.ts",
    componentDocs: "src/components",
    conventions: [
      "Install: `pnpm add @vllnt/ui` (or npm, yarn, bun) with its peers `react` and `react-dom` (>= 19), `tailwindcss` (^3.4) and `next-themes` (>= 0.4). Install `next` too unless you alias `next/link`, `next/image` and `next/navigation`. Details: [README › Install](../README.md#install).",
      "Setup: import `@vllnt/ui/styles.css` once at the app root, add the preset from `@vllnt/ui/tailwind-preset`, and spread `uiPreset.content` into your Tailwind `content` (Tailwind 3 ignores a preset's `content` once the config sets its own). Details: [README › Setup](../README.md#setup).",
      "Registry installs also need `@vllnt/ui/tailwind-preset` and `@vllnt/ui/styles.css` for touch and spatial hit targets. Include the directories where the shadcn CLI writes components in the Tailwind `content`.",
      "Imports: every component comes from the root `@vllnt/ui` or from its subpath `@vllnt/ui/<name>`, where `<name>` is the file name of its page in `components/` (`components/button.md` is `@vllnt/ui/button`). A subpath exports the same names as the root for that component and loads only its own modules.",
      "Next.js with webpack (`next build --webpack`): a server component that imports the root `@vllnt/ui` makes every client component of the package a client reference of the route. Import by subpath, or add `experimental: { optimizePackageImports: [\"@vllnt/ui\"] }` to `next.config`. Turbopack, the default from Next 16, prunes the root import itself. Details: [README › Bundle size](../README.md#bundle-size).",
      "Theming: colours are OKLCH channel CSS variables (`--background`, `--foreground`, `--primary`, ...), used as `oklch(var(--name) / <alpha-value>)`. Override them after `styles.css`. Dark mode is the `dark` class on `<html>` (`next-themes` sets it). Use the token classes (`bg-background`, `text-muted-foreground`, `border-border`), not raw colours. Details: [README › Theming](../README.md#theming).",
      "`cn` and `cx`: import from `@vllnt/ui/utils`. `cn` joins class names and resolves Tailwind conflicts (the last class wins), the way the components merge their `className`; `cx` only joins, without the tailwind-merge cost.",
    ],
    copies: [["skills/vllnt-ui/SKILL.md", "skills/vllnt-ui/SKILL.md"]],
    directory: "packages/ui",
    docs: [
      ["docs/llms.txt", "Conventions (install, imports and subpaths, theming, `cn`) and one page per component"],
      ["README.md", "Install, theming, Tailwind setup and the full component list"],
      ["skills/vllnt-ui/SKILL.md", "Agent skill: choosing components and following the design tokens"],
      ["MIGRATION.md", "Breaking changes and how to migrate between versions"],
      ["CHANGELOG.md", "Release notes for every version"],
    ],
    generated: ["docs", "skills", "llms.txt"],
    index: "docs/llms.txt",
    summary:
      "React component library (ui-sdk behaviors, Tailwind CSS). Import from `@vllnt/ui`; docs for the installed version are in this folder.",
    title: "@vllnt/ui",
  },
  "ui-core": {
    copies: [],
    directory: "packages/ui-core",
    docs: [
      ["README.md", "Install and use the tokens, native themes and option unions"],
      ["tokens.json", "Design tokens (schema: tokens.schema.json)"],
      ["component-contracts.json", "Portable component contracts (schema: component-contracts.schema.json)"],
      ["CHANGELOG.md", "Release notes for every version"],
    ],
    generated: ["llms.txt"],
    summary:
      "Platform-neutral design tokens and component contracts shared by @vllnt/ui (web) and @vllnt/ui-native.",
    title: "@vllnt/ui-core",
  },
  "ui-native": {
    copies: [["docs/native/PARITY.md", "docs/PARITY.md"]],
    directory: "packages/ui-native",
    docs: [
      ["README.md", "Install, peers and local use in Expo and React Native"],
      ["registry.json", "Every native component module (schema: registry.schema.json)"],
      ["docs/PARITY.md", "Web vs native status of every component and the known props gaps"],
      ["CHANGELOG.md", "Release notes for every version"],
    ],
    generated: ["docs", "llms.txt"],
    summary:
      "Accessible React Native components that share the VLLNT UI tokens and option names (pairs with @vllnt/ui-core). Import each component from its subpath `@vllnt/ui-native/<name>`, where `<name>` is its folder in registry.json (`@vllnt/ui-native/button`), and `ThemeProvider` from `@vllnt/ui-native/theme`: Metro does not tree-shake, so the root `@vllnt/ui-native` bundles every component.",
    title: "@vllnt/ui-native",
  },
};

/**
 * Turns a Storybook docs page into plain Markdown: drops the MDX imports, comment
 * lines (`{/* api-table:start *\/}`) and the Storybook blocks (`<Meta />`, `<Canvas />`,
 * `<Controls />`, ...), keeps text, tables and code fences as written.
 */
export function mdxToMarkdown(source) {
  const lines = source.split("\n");
  const kept = [];
  let inFence = false;
  let inBlock = false;
  for (const line of lines) {
    if (/^\s*```/.test(line)) inFence = !inFence;
    if (inFence || /^\s*```/.test(line)) {
      kept.push(line);
      continue;
    }
    if (inBlock) {
      inBlock = !/\/>\s*$|<\/[A-Z][\w.]*>\s*$/.test(line);
      continue;
    }
    if (/^(import|export) /.test(line) || /^\s*\{\/\*.*\*\/\}\s*$/.test(line)) continue;
    if (/^\s*<\/?[A-Z]/.test(line)) {
      inBlock = !/\/>\s*$|<\/[A-Z][\w.]*>\s*$|^\s*<\/[A-Z]/.test(line);
      continue;
    }
    kept.push(line);
  }
  return `${kept.join("\n").replace(/\n{3,}/g, "\n\n").trim()}\n`;
}

/**
 * Title (`# heading`) and the intro: the first paragraph between the title and the first
 * `##` section. Blocks are split at blank lines outside code fences, so a fence with a blank
 * line in it stays one code block and is never taken for the paragraph. No intro gives no
 * summary, never text from a later section.
 */
export function describe(markdown) {
  const title = /^# (.+)$/m.exec(markdown)?.[1].trim();
  const afterTitle = title ? markdown.slice(markdown.indexOf(`# ${title}`) + title.length + 2) : markdown;
  const blocks = [""];
  for (const { inside, line } of fenced(afterTitle.split("\n"))) {
    if (!inside && headingLevel(line) === 2) break;
    if (!inside && line.trim() === "") blocks.push("");
    else blocks[blocks.length - 1] += `${line}\n`;
  }
  const paragraph = blocks.map((block) => block.trim()).find((block) => block && !/^[#`|<>-]/.test(block));
  return { summary: paragraph?.replace(/\s+/g, " "), title };
}

function walk(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

/**
 * Exports of the barrel, grouped by component folder (`atoms/button`): the value names
 * and the type names (`type X` in an `export { … }`, or every name of an `export type { … }`).
 */
export function barrelExports(barrel) {
  const folders = new Map();
  for (const [, typeOnly, names, from] of barrel.matchAll(/export\s+(type\s+)?\{([^}]*)\}\s*from\s*"\.\/([^"]+)"/g)) {
    const folder = from.split("/").slice(0, 2).join("/");
    const exports = folders.get(folder) ?? { types: [], values: [] };
    for (const name of names.split(",").map((entry) => entry.trim()).filter(Boolean)) {
      const exported = name.replace(/^type\s+/, "").split(/\s+as\s+/).at(-1);
      if (typeOnly || /^type\s/.test(name)) exports.types.push(exported);
      else exports.values.push(exported);
    }
    folders.set(folder, exports);
  }
  return folders;
}

/** Heading level of a Markdown line (`## A` is 2), or 0. */
function headingLevel(line) {
  return /^(#{1,6}) \S/.exec(line)?.[1].length ?? 0;
}

/** Each line with whether it sits inside a code fence. */
function fenced(lines) {
  let inFence = false;
  return lines.map((line) => {
    const fence = /^\s*```/.test(line);
    const inside = inFence || fence;
    if (fence) inFence = !inFence;
    return { inside, line };
  });
}

/** The page split at its `## ` headings (outside code fences); the first part has no heading. */
export function splitSections(markdown) {
  const sections = [{ heading: undefined, lines: [] }];
  for (const { inside, line } of fenced(markdown.split("\n"))) {
    if (!inside && headingLevel(line) === 2) sections.push({ heading: line.slice(3).trim(), lines: [line] });
    else sections.at(-1).lines.push(line);
  }
  return sections;
}

/**
 * Headings left with nothing under them once the Storybook blocks are gone. A `##`
 * heading is removed. A run of empty `###` (or deeper) headings, one per Storybook
 * story, becomes one line that names them, since the story names are the states
 * and variants the component was built for.
 */
export function collapseEmptyHeadings(markdown) {
  const lines = fenced(markdown.split("\n"));
  const nextContent = (index) => lines.findIndex((entry, at) => at > index && entry.line.trim() !== "");
  const isEmpty = (index) => {
    const level = headingLevel(lines[index].line);
    const next = nextContent(index);
    if (!level || lines[index].inside) return false;
    return next === -1 || (!lines[next].inside && headingLevel(lines[next].line) > 0 && headingLevel(lines[next].line) <= level);
  };
  const output = [];
  let stories = [];
  const flush = () => {
    if (stories.length > 0) output.push(`Stories (states and variants): ${stories.join(", ")}.`, "");
    stories = [];
  };
  for (const [index, { line }] of lines.entries()) {
    if (isEmpty(index)) {
      if (headingLevel(line) >= 3) stories.push(line.replace(/^#+ /, "").trim());
      continue;
    }
    if (stories.length > 0 && line.trim() === "") continue;
    flush();
    output.push(line);
  }
  flush();
  return `${output.join("\n").replace(/\n{3,}/g, "\n\n").trim()}\n`;
}

/**
 * The `## Import` section: the component's subpath and the root entry, with the names the
 * barrel exports, values first, then types as `type X`.
 */
export function importSection(name, { types, values }, packageName = "@vllnt/ui") {
  const entries = [...values, ...types.map((type) => `type ${type}`)];
  const names = entries.join(", ");
  const list = names.length > 60 ? `{\n  ${entries.join(",\n  ")},\n}` : `{ ${names} }`;
  return [
    "## Import",
    "",
    "```tsx",
    `// Subpath: this component's modules only`,
    `import ${list} from "${packageName}/${name}"`,
    "",
    `// Root entry: the same names`,
    `import ${list} from "${packageName}"`,
    "```",
    "",
  ].join("\n");
}

/**
 * The packed page of one component: the Storybook page in plain Markdown, with the
 * generated `## Import` section, without the sections and links that only make sense
 * on the site or for the latest code, and with empty story headings collapsed.
 */
export function componentPage(markdown, name, exports) {
  const sections = splitSections(markdown).filter((section) => !DROPPED_SECTIONS.includes(section.heading));
  const imports = { heading: "Import", lines: importSection(name, exports).split("\n") };
  const at = sections.findIndex((section) => section.heading === "Import");
  if (at === -1) sections.splice(1, 0, imports);
  else sections[at] = imports;
  const page = sections.map((section) => section.lines.join("\n").trim()).join("\n\n");
  return collapseEmptyHeadings(page.replace(LATEST_ONLY_LINK, "$1"));
}

/**
 * One page per exported component folder of the barrel, from the folder's Storybook
 * docs page, written to `docs/components/<folder name>.md`. Throws when an exported
 * folder has no docs page, so a new component cannot ship without one. Sorted by path.
 */
export function planComponentDocs(packageDirectory, config) {
  const sourceDirectory = join(packageDirectory, config.componentDocs);
  const sources = new Map();
  for (const path of walk(sourceDirectory).filter((file) => file.endsWith(".mdx"))) {
    const folder = relative(sourceDirectory, path).split("/").slice(0, 2).join("/");
    if (sources.has(folder)) throw new Error(`${folder} has two docs pages: ${basename(sources.get(folder))} and ${basename(path)}`);
    sources.set(folder, path);
  }
  const pages = [];
  const undocumented = [];
  const withoutIntro = [];
  for (const [folder, exports] of barrelExports(readFileSync(join(packageDirectory, config.barrel), "utf8"))) {
    if (exports.values.length === 0) continue;
    const source = sources.get(folder);
    if (!source) {
      undocumented.push(folder);
      continue;
    }
    const [group, name] = folder.split("/");
    const markdown = componentPage(mdxToMarkdown(readFileSync(source, "utf8")), name, exports);
    const page = { folder, group, markdown, path: join("docs", "components", `${name}.md`), ...describe(markdown) };
    if (!page.summary) withoutIntro.push(relative(packageDirectory, source));
    pages.push(page);
  }
  if (undocumented.length > 0) {
    throw new Error(
      `Exported components without a docs page: ${undocumented.join(", ")}. ` +
        "Add `<name>.mdx` next to each one (`pnpm -F @vllnt/ui storybook:generate-docs` writes a first draft; check its Usage example).",
    );
  }
  if (withoutIntro.length > 0) {
    throw new Error(
      `Docs pages without an intro: ${withoutIntro.join(", ")}. ` +
        "docs/llms.txt describes each component with the paragraph under the page's `# Title`; add one sentence on what the component is for there.",
    );
  }
  const paths = pages.map((entry) => entry.path);
  const duplicate = paths.find((path, index) => paths.indexOf(path) !== index);
  if (duplicate) throw new Error(`Two component docs write ${duplicate}`);
  return pages.sort((a, b) => a.path.localeCompare(b.path));
}

/** The package's root llms.txt (https://llmstxt.org), with links relative to the package root. */
export function renderLlms(config) {
  const sections = [
    `# ${config.title}`,
    `> ${config.summary}`,
    "## Docs",
    config.docs.map(([path, note]) => `- [${path}](./${path}): ${note}`).join("\n"),
    "## Ecosystem",
    ECOSYSTEM,
  ];
  return `${sections.join("\n\n")}\n`;
}

/** `docs/llms.txt`: the shared conventions, the other package docs, and a link to every component page, relative to `docs/`. */
export function renderDocsIndex(config, pages) {
  const rank = (group) => (LEVELS.includes(group) ? LEVELS.indexOf(group) : LEVELS.length);
  const groups = [...new Set(pages.map((page) => page.group))].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  const sections = [
    `# ${config.title} docs`,
    `> Docs for the installed version of ${config.title}: the conventions every component follows, then one page per exported component (import, props, variants, states and an example). Links are relative to this file.`,
    "## Conventions",
    config.conventions.map((line) => `- ${line}`).join("\n"),
    "## Package docs",
    config.docs
      .filter(([path]) => path !== config.index)
      .map(([path, note]) => `- [${path}](../${path}): ${note}`)
      .join("\n"),
  ];
  for (const group of groups) {
    const heading = group.charAt(0).toUpperCase() + group.slice(1);
    const items = pages
      .filter((page) => page.group === group)
      .map((page) => `- [${page.title ?? basename(page.path, ".md")}](./${relative("docs", page.path)})${page.summary ? `: ${page.summary}` : ""}`);
    sections.push(`## Components: ${heading}`, items.join("\n"));
  }
  return `${sections.join("\n\n")}\n`;
}

export function clean(config, packageDirectory = join(root, config.directory)) {
  for (const path of config.generated) rmSync(join(packageDirectory, path), { force: true, recursive: true });
}

export function write(config, packageDirectory = join(root, config.directory)) {
  clean(config, packageDirectory);
  for (const [from, to] of config.copies) {
    mkdirSync(dirname(join(packageDirectory, to)), { recursive: true });
    cpSync(join(root, from), join(packageDirectory, to));
  }
  const pages = config.componentDocs ? planComponentDocs(packageDirectory, config) : [];
  for (const page of pages) {
    mkdirSync(dirname(join(packageDirectory, page.path)), { recursive: true });
    writeFileSync(join(packageDirectory, page.path), page.markdown);
  }
  if (config.index) writeFileSync(join(packageDirectory, config.index), renderDocsIndex(config, pages));
  writeFileSync(join(packageDirectory, "llms.txt"), renderLlms(config));
  return pages.length;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [command, name] = process.argv.slice(2);
  const config = PACKAGES[name];
  if (!config || !["clean", "write"].includes(command)) {
    console.error(`Usage: agent-docs.mjs <write|clean> <${Object.keys(PACKAGES).join("|")}>`);
    process.exit(1);
  }
  if (command === "clean") clean(config);
  else console.log(`${config.title}: wrote llms.txt and ${write(config)} component docs`);
}
