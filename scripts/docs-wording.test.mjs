import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const COMPONENTS = fileURLToPath(new URL("../packages/ui/src/components", import.meta.url));

test("component docs never name Radix: 0.4.0 has none, so a page says ui-sdk or native element props", () => {
  const found = readdirSync(COMPONENTS, { recursive: true })
    .filter((entry) => entry.endsWith(".mdx"))
    .flatMap((entry) =>
      readFileSync(join(COMPONENTS, entry), "utf8")
        .split("\n")
        .flatMap((line, index) => (/radix/i.test(line) ? [`${entry}:${index + 1}`] : [])),
    );
  assert.deepEqual(found, []);
});

/** The code fences of a page's `## Usage` section. */
function usageBlocks(mdx) {
  const section = /^## Usage\s*\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(mdx)?.[1] ?? "";
  return [...section.matchAll(/```tsx\n([\s\S]*?)```/g)].map((fence) => fence[1]);
}

/** The generator's stand-ins: `<Name>Name content</Name>` and `<Name.displayName />`. */
function isPlaceholder(code) {
  return /\.displayName\b/.test(code) || /<([\w.]+)>\s*\1 content\s*<\/\1>/.test(code);
}

test("the placeholder check flags the generator's stand-ins and no real example", () => {
  assert.equal(isPlaceholder("<Input>Input content</Input>"), true);
  assert.equal(isPlaceholder("<Menubar>\n  <Menubar.displayName />\n</Menubar>"), true);
  assert.equal(isPlaceholder('<SkipLink>Skip to content</SkipLink>'), false);
  assert.equal(isPlaceholder("<Card>Highlighted content</Card>"), false);
  assert.deepEqual(
    usageBlocks("## Usage\n\n```tsx\n<A />\n```\n\n### Note\n\n```tsx\n<B />\n```\n\n## API\n\n```tsx\n<C />\n```\n"),
    ["<A />\n", "<B />\n"],
  );
});

test("component usage examples are real: no `Name content` stand-in and no `.displayName` part", () => {
  const found = readdirSync(COMPONENTS, { recursive: true })
    .filter((entry) => entry.endsWith(".mdx"))
    .filter((entry) => usageBlocks(readFileSync(join(COMPONENTS, entry), "utf8")).some(isPlaceholder));
  assert.deepEqual(
    found.sort().map((entry) => `${entry}: replace the placeholder Usage example with a real render from the component's stories`),
    [],
  );
});

const REGISTRY = fileURLToPath(new URL("../apps/registry", import.meta.url));
const PAGES = "content/components";

test("component pages never say they have no runtime dependency: every registry item installs @vllnt/ui", () => {
  const claim = /no runtime dependency|sans dependance d'execution/i;
  const pages = readdirSync(join(REGISTRY, PAGES), { recursive: true })
    .filter((entry) => entry.endsWith(".mdx"))
    .map((entry) => join(PAGES, entry));
  const found = [...pages, "scripts/generate-component-mdx.ts"].filter((file) =>
    claim.test(readFileSync(join(REGISTRY, file), "utf8")),
  );
  assert.deepEqual(found, []);
});
