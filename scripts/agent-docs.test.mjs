import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import {
  barrelExports,
  clean,
  collapseEmptyHeadings,
  componentPage,
  describe,
  mdxToMarkdown,
  PACKAGES,
  planComponentDocs,
  renderDocsIndex,
  renderLlms,
  splitSections,
  write,
} from "./agent-docs.mjs";

const root = join(import.meta.dirname, "..");

const BARREL = `export { Button, type ButtonProps, buttonVariants } from "./atoms/button/button";
export {
  AnimatedBeam,
  type AnimatedBeamProps,
} from "./atoms/animated-beam/animated-beam";
export { BarChart } from "./organisms/chart/bar-chart";
export { LineChart as Line } from "./organisms/chart/line-chart";
export { type OnlyTypes } from "./molecules/types-only/types-only";
export type { ButtonSize as Size } from "./atoms/button/button";
`;

const STORYBOOK_PAGE = `import { Meta, Primary, Controls, Canvas } from '@storybook/addon-docs/blocks'
import * as Stories from './button.stories'

<Meta of={Stories} />

# Button

Interactive button with multiple
variants and sizes.

<Primary />

## Installation

\`\`\`bash
pnpm dlx shadcn@latest add https://ui.vllnt.com/r/button.json
\`\`\`

## Import

\`\`\`tsx
import { Button } from '@vllnt/ui'
\`\`\`

## Usage

\`\`\`tsx
<Button>Click me</Button>
\`\`\`

<Canvas
  of={Stories.Default}
  sourceState="shown"
/>

## API Reference

<Controls />

{/* api-table:start */}

| Prop | Type |
| ---- | ---- |
| \`asChild\` | \`boolean\` |
| \`size\` | [\`ButtonSize\`](https://github.com/vllnt/ui/blob/main/packages/ui/src/components/atoms/button/button.tsx) |

{/* api-table:end */}

## Examples

### Disabled

<Canvas of={Stories.Disabled} />

### With Icon

<Canvas of={Stories.WithIcon} />

## Penpot mapping

Family \`atom / Button\`, lock 1.x.

## Dependencies

- \`@vllnt/ui@^0.4.0\`
`;

/** A package folder with the given barrel and Storybook pages (`atoms/button/button.mdx` -> source). */
function fixturePackage(pages, barrel = BARREL) {
  const directory = mkdtempSync(join(tmpdir(), "agent-docs-"));
  for (const [path, source] of Object.entries(pages)) {
    mkdirSync(join(directory, "src/components", path, ".."), { recursive: true });
    writeFileSync(join(directory, "src/components", path), source);
  }
  writeFileSync(join(directory, "src/components/index.ts"), barrel);
  return directory;
}

const SMALL_PAGE = (title) => `# ${title}\n\nA ${title}.\n\n## Usage\n\n\`\`\`tsx\n<${title} />\n\`\`\`\n`;

test("mdxToMarkdown drops imports, comment lines and Storybook blocks, keeps text, code and tables", () => {
  const markdown = mdxToMarkdown(STORYBOOK_PAGE);
  assert.doesNotMatch(markdown, /addon-docs|button\.stories|<Meta|<Primary|<Canvas|<Controls|sourceState|api-table/);
  assert.match(markdown, /^# Button\n\nInteractive button with multiple\nvariants and sizes\.\n/);
  assert.match(markdown, /```tsx\n<Button>Click me<\/Button>\n```/);
  assert.match(markdown, /\| `asChild` \| `boolean` \|\n/);
  assert.doesNotMatch(markdown, /\n{3,}/);
});

test("describe returns the title and the first paragraph", () => {
  assert.deepEqual(describe(mdxToMarkdown(STORYBOOK_PAGE)), {
    summary: "Interactive button with multiple variants and sizes.",
    title: "Button",
  });
  assert.deepEqual(describe("# Label\n\n## Installation\n"), { summary: undefined, title: "Label" });
});

test("describe takes the intro only, never code or text from a later section", () => {
  const importOnly = '# Label\n\n## Import\n\n```tsx\nimport { Label } from "@vllnt/ui/label"\n\n// Root entry: the same names\nimport { Label } from "@vllnt/ui"\n```\n\n## API Reference\n\nAlso accepts the props of `Label`.\n';
  assert.deepEqual(describe(importOnly), { summary: undefined, title: "Label" });
  assert.equal(describe(`# Label\n\nAccessible form label.\n\n${importOnly.slice(9)}`).summary, "Accessible form label.");
});

test("planComponentDocs fails on a page without an intro, naming the page and the fix", () => {
  const directory = fixturePackage(
    { "atoms/button/button.mdx": "# Button\n\n## Usage\n\n```tsx\n<Button />\n```\n" },
    'export { Button } from "./atoms/button/button";\n',
  );
  try {
    assert.throws(
      () => planComponentDocs(directory, PACKAGES.ui),
      /Docs pages without an intro: src\/components\/atoms\/button\/button\.mdx\. .*add one sentence on what the component is for/,
    );
  } finally {
    rmSync(directory, { force: true, recursive: true });
  }
});

/** The `### Name` entries of a page's `## Type Definitions` section. */
function documentedTypeNames(markdown) {
  const section = splitSections(markdown).find((entry) => entry.heading === "Type Definitions");
  return (section?.lines ?? []).filter((line) => line.startsWith("### ")).map((line) => line.slice(4).trim());
}

const uiPages = planComponentDocs(join(root, PACKAGES.ui.directory), PACKAGES.ui);
const uiExports = barrelExports(readFileSync(join(root, PACKAGES.ui.directory, PACKAGES.ui.barrel), "utf8"));

test("packed ui pages document only types an agent can import from the page's subpath", () => {
  const notImportable = uiPages.flatMap((page) => {
    const { types, values } = uiExports.get(page.folder);
    return documentedTypeNames(page.markdown)
      .filter((name) => !types.includes(name) && !values.includes(name))
      .map((name) => `${page.folder}: ${name}`);
  });
  assert.deepEqual(
    notImportable,
    [],
    "Export each type from src/components/index.ts if a prop takes it, or run `pnpm -F @vllnt/ui storybook:generate-docs --api-only` to drop internal ones",
  );
});

test("every docs/llms.txt description of a ui component is prose, not code", () => {
  const code = uiPages
    .filter((page) => !page.summary || /^(\/\/|import |export )|```/.test(page.summary))
    .map((page) => `${page.folder}: ${page.summary}`);
  assert.deepEqual(code, []);
});

test("componentPage gives subpath and root imports and drops site, repo and design-tool content", () => {
  const page = componentPage(mdxToMarkdown(STORYBOOK_PAGE), "button", { types: [], values: ["Button", "buttonVariants"] });
  assert.match(
    page,
    /## Import\n\n```tsx\n\/\/ Subpath: this component's modules only\nimport \{ Button, buttonVariants \} from "@vllnt\/ui\/button"\n\n\/\/ Root entry: the same names\nimport \{ Button, buttonVariants \} from "@vllnt\/ui"\n```/,
  );
  assert.equal(page.match(/^## Import$/gm).length, 1);
  assert.doesNotMatch(page, /## Installation|shadcn|ui\.vllnt\.com|github\.com|## Penpot|lock 1\.x|## Dependencies/);
  assert.match(page, /\| `size` \| `ButtonSize` \|/);
  assert.match(page, /## Examples\n\nStories \(states and variants\): Disabled, With Icon\.\n/);
  assert.ok(page.indexOf("## Import") < page.indexOf("## Usage"));
});

test("componentPage adds the import section after the intro when the page has none", () => {
  const page = componentPage("# Card\n\nA card.\n\n## Usage\n\n```tsx\n<Card />\n```\n", "card", { types: [], values: ["Card"] });
  assert.match(page, /^# Card\n\nA card\.\n\n## Import\n\n```tsx\n[^]*from "@vllnt\/ui\/card"\n[^]*\n```\n\n## Usage/);
});

test("componentPage lists the exported types after the values, as type imports", () => {
  const page = componentPage("# Card\n\nA card.\n", "card", { types: ["CardProps"], values: ["Card"] });
  assert.match(page, /import \{ Card, type CardProps \} from "@vllnt\/ui\/card"\n/);
  assert.match(page, /import \{ Card, type CardProps \} from "@vllnt\/ui"\n/);
});

test("collapseEmptyHeadings keeps code fences and headings with content", () => {
  const markdown = "## Usage\n\n```bash\n# not a heading\n```\n\n## API Reference\n\n## Notes\n\n### Kept\n\nText.\n";
  assert.equal(collapseEmptyHeadings(markdown), "## Usage\n\n```bash\n# not a heading\n```\n\n## Notes\n\n### Kept\n\nText.\n");
});

test("renderLlms links the package docs relative to the package root", () => {
  const llms = renderLlms(PACKAGES.ui);
  assert.match(llms, /^# @vllnt\/ui\n\n> /);
  assert.match(llms, /- \[docs\/llms\.txt\]\(\.\/docs\/llms\.txt\): Conventions/);
  assert.match(llms, /- \[README\.md\]\(\.\/README\.md\): /);
  assert.match(llms, /## Ecosystem\n\n- \[vllnt oss\]\(https:\/\/oss\.vllnt\.com\/llms\.txt\)/);
  assert.doesNotMatch(llms, /github\.com|ui\.vllnt\.com/);
});

test("renderDocsIndex gives the conventions and links every page relative to docs/, levels in order", () => {
  const index = renderDocsIndex(PACKAGES.ui, [
    { group: "organisms", path: "docs/components/chart.md", title: "Chart" },
    { group: "atoms", path: "docs/components/button.md", summary: "A button.", title: "Button" },
  ]);
  assert.match(index, /^# @vllnt\/ui docs\n\n> /);
  for (const convention of [/pnpm add @vllnt\/ui/, /@vllnt\/ui\/styles\.css/, /@vllnt\/ui\/<name>/, /optimizePackageImports/, /OKLCH/, /`cn`[^\n]*@vllnt\/ui\/utils/]) {
    assert.match(index, convention);
  }
  assert.match(index, /- \[README\.md\]\(\.\.\/README\.md\): /);
  assert.doesNotMatch(index, /\(\.\.\/docs\/llms\.txt\)/);
  assert.match(index, /- \[Button\]\(\.\/components\/button\.md\): A button\./);
  assert.ok(index.indexOf("## Components: Atoms") < index.indexOf("## Components: Organisms"));
  assert.doesNotMatch(index, /https?:\/\//);
});

test("every package lists its generated paths in files, gitignore and docs", () => {
  const gitignore = readFileSync(join(root, ".gitignore"), "utf8");
  for (const [name, config] of Object.entries(PACKAGES)) {
    const manifest = JSON.parse(readFileSync(join(root, config.directory, "package.json"), "utf8"));
    assert.equal(manifest.scripts.prepack, `node ../../scripts/agent-docs.mjs write ${name}`, name);
    assert.equal(manifest.scripts.postpack, `node ../../scripts/agent-docs.mjs clean ${name}`, name);
    for (const path of config.generated) {
      assert.ok(manifest.files.includes(path), `${name} files must include ${path}`);
      assert.ok(gitignore.includes(`${config.directory}/${path}`), `.gitignore must list ${config.directory}/${path}`);
    }
    for (const [path] of config.docs) {
      const shipped = manifest.files.some((entry) => path === entry || path.startsWith(`${entry}/`));
      assert.ok(shipped, `${name} links ${path} but does not ship it`);
    }
  }
});

test("barrelExports groups value and type exports by component folder", () => {
  assert.deepEqual(Object.fromEntries(barrelExports(BARREL)), {
    "atoms/animated-beam": { types: ["AnimatedBeamProps"], values: ["AnimatedBeam"] },
    "atoms/button": { types: ["ButtonProps", "Size"], values: ["Button", "buttonVariants"] },
    "molecules/types-only": { types: ["OnlyTypes"], values: [] },
    "organisms/chart": { types: [], values: ["BarChart", "Line"] },
  });
});

test("planComponentDocs fails when an exported component has no docs page", () => {
  const directory = fixturePackage({ "atoms/button/button.mdx": STORYBOOK_PAGE });
  try {
    assert.throws(
      () => planComponentDocs(directory, PACKAGES.ui),
      /Exported components without a docs page: atoms\/animated-beam, organisms\/chart\./,
    );
  } finally {
    rmSync(directory, { force: true, recursive: true });
  }
});

test("write fills a package with docs, docs/llms.txt and llms.txt, clean removes them", () => {
  const directory = fixturePackage({
    "atoms/animated-beam/animated-beam.mdx": SMALL_PAGE("AnimatedBeam"),
    "atoms/button/button.mdx": STORYBOOK_PAGE,
    // A folder's page is named after the folder, which is also the subpath.
    "organisms/chart/area-chart.mdx": SMALL_PAGE("Chart"),
  });
  try {
    const config = { ...PACKAGES.ui, copies: [] };

    // types-only exports no value, so it needs no page.
    assert.equal(write(config, directory), 3);
    const button = readFileSync(join(directory, "docs/components/button.md"), "utf8");
    assert.match(button, /^# Button\n\nInteractive/);
    assert.match(button, /import \{ Button, buttonVariants, type ButtonProps, type Size \} from "@vllnt\/ui\/button"/);
    assert.match(readFileSync(join(directory, "docs/components/chart.md"), "utf8"), /import \{ BarChart, Line \} from "@vllnt\/ui\/chart"/);
    assert.equal(existsSync(join(directory, "docs/components/types-only.md")), false);
    const index = readFileSync(join(directory, "docs/llms.txt"), "utf8");
    assert.match(index, /\[Button\]\(\.\/components\/button\.md\)/);
    assert.match(index, /\[Chart\]\(\.\/components\/chart\.md\)/);
    assert.match(readFileSync(join(directory, "llms.txt"), "utf8"), /\(\.\/docs\/llms\.txt\)/);

    clean(config, directory);
    assert.equal(existsSync(join(directory, "docs")), false);
    assert.equal(existsSync(join(directory, "llms.txt")), false);
    assert.equal(existsSync(join(directory, "src/components/atoms/button/button.mdx")), true);
  } finally {
    rmSync(directory, { force: true, recursive: true });
  }
});

test("@vllnt/ui has a page for every exported component, with no site, repo or brand content", () => {
  const config = PACKAGES.ui;
  const directory = join(root, config.directory);
  const pages = planComponentDocs(directory, config);
  const exported = [...barrelExports(readFileSync(join(directory, config.barrel), "utf8"))].filter(([, { values }]) => values.length > 0);
  assert.equal(pages.length, exported.length);

  // "vllnt" only as the package name, the CSS API (`--vllnt-*` variables, `vllnt-*`
  // classes) and on the page of VllntMark, the exported brand mark component.
  const leaks = pages
    .filter(({ path }) => path !== "docs/components/vllnt-mark.md")
    .flatMap(({ markdown, path }) =>
      markdown
        .split("\n")
        .filter((line) => /https?:\/\/(?:ui\.vllnt\.com|github\.com\/vllnt)/.test(line) || /vllnt/i.test(line.replace(/@vllnt\/ui[\w/-]*|-?-vllnt-[\w-]+|\bvllnt-[\w-]+/g, "")))
        .map((line) => `${path}: ${line}`),
    );
  assert.deepEqual(leaks, []);
});

/** The text of each inline code span on a page, outside code fences (`` `a` `` and ``` ``a`b`` ```). */
function codeSpans(markdown) {
  return markdown
    .split(/^\s*```.*$[^]*?^\s*```\s*$/m)
    .flatMap((prose) => [...prose.matchAll(/(`+)([^`]|[^`][^]*?[^`])\1(?!`)/g)].map((match) => match[2]));
}

test("codeSpans reads single and double backtick spans, and skips code fences", () => {
  assert.deepEqual(codeSpans("A `a<b` and ``c`d``.\n\n```tsx\n`not` a span\n```\n\n`e`"), ["a<b", "c`d", "e"]);
});

test("@vllnt/ui pages keep raw characters in code spans, never HTML entities", () => {
  // Markdown shows `&lt;` inside a code span as the four characters, not as `<`.
  const entities = planComponentDocs(join(root, PACKAGES.ui.directory), PACKAGES.ui).flatMap(({ markdown, path }) =>
    codeSpans(markdown)
      .filter((span) => /&(?:[a-z]+|#\d+|#x[\da-f]+);/i.test(span))
      .map((span) => `${path}: \`${span}\``),
  );
  assert.deepEqual(entities, []);
});

/**
 * The barrel's type exports as `[folder, name]` pairs, read here rather than through
 * `barrelExports`, so the test below does not depend on the code it checks.
 */
function barrelTypes(barrel) {
  return [...barrel.matchAll(/export\s+(type\s+)?\{([^}]*)\}\s*from\s*"\.\/([^"]+)"/g)].flatMap(([, typeOnly, names, from]) =>
    names
      .split(",")
      .map((entry) => entry.trim())
      .filter((entry) => entry && (typeOnly || entry.startsWith("type ")))
      .map((entry) => [from.split("/").slice(0, 2).join("/"), entry.replace(/^type\s+/, "").split(/\s+as\s+/).at(-1)]),
  );
}

test("@vllnt/ui pages import every type the barrel exports for the component", () => {
  const config = PACKAGES.ui;
  const directory = join(root, config.directory);
  const pages = new Map(planComponentDocs(directory, config).map((page) => [page.folder, page.markdown]));
  const expected = barrelTypes(readFileSync(join(directory, config.barrel), "utf8")).filter(([folder]) => pages.has(folder));
  assert.ok(expected.length > 100, `expected the barrel to export over 100 component types, read ${expected.length}`);
  const missing = expected
    .filter(([folder, type]) => {
      const imports = /## Import\n\n```tsx\n([^]*?)```/.exec(pages.get(folder))?.[1] ?? "";
      return !new RegExp(`\\btype ${type}\\b`).test(imports);
    })
    .map(([folder, type]) => `${folder}: type ${type}`);
  assert.deepEqual(missing, []);
  assert.match(pages.get("molecules/transaction-list"), /^ {2}type Transaction,$/m);
});
