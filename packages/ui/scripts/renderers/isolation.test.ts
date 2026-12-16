import assert from "node:assert/strict";
import {
  appendFile,
  copyFile,
  cp,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

import { build } from "esbuild";

import budgets from "./budgets.json" with { type: "json" };
import {
  buildRendererStyles,
  bundleBadgeResolver,
  type RendererBuild,
} from "./build.ts";
import {
  type RendererTarget,
  rendererTargets,
  targetNames,
} from "./isolation.ts";
import { packRenderer } from "./pack.ts";
import { entrySize } from "./targets/measure.ts";

const packagesDirectory = resolve(import.meta.dirname, "../../..");
const fixtureEntries = {
  wc: {
    "badge.js": `import { resolveBadgeStyles } from "./resolver.js";
export const badgeClass = () => resolveBadgeStyles().rootClass;
export function registerBadge(registry = customElements) {
  if (!registry.get("vllnt-badge")) registry.define("vllnt-badge", class extends HTMLElement {});
}
`,
  },
  vue: {
    "badge.js": `import { h } from "vue";
import { resolveBadgeStyles } from "./resolver.js";
export const Badge = () => h("span", { class: resolveBadgeStyles().rootClass });
`,
  },
  solid: {
    "badge.js": `import { createComponent } from "solid-js";
import { resolveBadgeStyles } from "./resolver.js";
export const Badge = () => createComponent(() => resolveBadgeStyles().rootClass, {});
`,
  },
  svelte: {
    "Badge.svelte": `<script>
  import { resolveBadgeStyles } from "./resolver.js";
</script>
<span class={resolveBadgeStyles().rootClass}></span>
`,
  },
};

async function stageFixture(
  target: RendererTarget,
  scratch: string,
  shared: string,
) {
  const source = join(scratch, `ui-${target}`);
  const dist = join(source, "dist");
  await cp(shared, dist, { recursive: true });
  await copyFile(
    join(packagesDirectory, `ui-${target}/package.json`),
    join(source, "package.json"),
  );
  for (const [file, contents] of Object.entries(fixtureEntries[target])) {
    await writeFile(join(dist, file), contents);
    const exports = target === "svelte" ? "{ default as Badge }" : "*";
    await writeFile(
      join(dist, "index.js"),
      `export ${exports} from "./${file}";\n`,
    );
  }
  const peer = rendererTargets[target].peer;
  const badgeTypes = peer
    ? `export type Framework = typeof import("${peer}");\n`
    : "export declare const badgeClass: () => string;\n";
  await writeFile(join(dist, "badge.d.ts"), badgeTypes);
  await writeFile(join(dist, "index.d.ts"), 'export * from "./badge.js";\n');
  for (const name of target === "vue" ? ["button", "heading"] : []) {
    await writeFile(join(dist, `${name}.js`), 'export * from "./badge.js";\n');
    await writeFile(join(dist, `${name}.d.ts`), 'export * from "./badge.js";\n');
  }
  return source;
}

interface Negative {
  name: string;
  importer: string;
  source: string;
  error: RegExp;
  target?: RendererTarget;
  bundle?: boolean;
  /** Pad the entry to land this many bytes over its recorded baseline, whatever size the fixture has. `source` is unused. */
  growth?: number;
}

/** Append a constant that puts a fixture entry exactly `growth` bytes over the baseline the size gate records for it. */
async function padToGrowth(fixture: string, target: RendererTarget, importer: string, growth: number) {
  const { peer } = rendererTargets[target];
  const entry = `./dist/${importer}`;
  const baselines: Readonly<Record<string, { bytes: number }>> = budgets.js.baselines;
  const baseline = baselines[`@vllnt/ui-${target} ${entry}`];
  assert.ok(baseline, `${target} ${entry} has no JS size baseline.`);
  const path = join(fixture, entry);
  const original = await readFile(path, "utf8");
  const pad = (length: number) => `${original}\nexport const sizeProbe = "${"x".repeat(length)}";\n`;
  await writeFile(path, pad(0));
  const { bytes } = await entrySize(fixture, entry, peer);
  await writeFile(path, pad(baseline.bytes + growth - bytes));
  assert.equal((await entrySize(fixture, entry, peer)).bytes, baseline.bytes + growth);
}

const negatives: Negative[] = [
  {
    name: "a forbidden runtime edge",
    importer: "resolver.js",
    source: '\nexport const leaked = () => import("react/jsx-runtime");\n',
    error: /resolver\.js: forbidden runtime import edge "react\/jsx-runtime"/,
  },
  {
    name: "a forbidden type-only edge",
    importer: "badge.d.ts",
    source: '\nexport type Leaked = import("react").ReactNode;\n',
    error: /badge\.d\.ts: forbidden type import edge "react"/,
  },
  {
    name: "React inlined by the original esbuild build",
    importer: "bundled-react.js",
    source: 'export { createElement } from "react";',
    bundle: true,
    error: /Forbidden renderer build inputs:.*node_modules\/react\//,
  },
  {
    name: "the matching Svelte peer inlined by the original esbuild build",
    importer: "bundled-svelte.js",
    source: 'export { cubicIn } from "svelte/easing";',
    bundle: true,
    error: /Forbidden renderer build inputs:.*node_modules\/svelte\/src\/easing\//,
    target: "svelte",
  },
  {
    name: "a computed dynamic import",
    importer: "badge.js",
    source: "\nexport const load = (name) => import(name);\n",
    error: /badge\.js: unresolvable import edge "<computed name>"/,
  },
  {
    name: "a computed require",
    importer: "badge.js",
    source: "\nexport const load = (name) => require(name);\n",
    error: /badge\.js: unresolvable import edge "<computed name>"/,
  },
  {
    name: "an ambient React type",
    importer: "badge.d.ts",
    source: "\nexport type Leaked = React.ReactNode;\n",
    error: /badge\.d\.ts.*Cannot find namespace 'React'/,
  },
  {
    name: "an invalid declaration",
    importer: "badge.d.ts",
    source: "\nexport type Broken = ;\n",
    error: /badge\.d\.ts.*Type expected/,
  },
  {
    name: "an uppercase CSS import in an unexported stylesheet",
    importer: "extra.css",
    source: '@IMPORT "vue/styles.css";\n',
    error: /extra\.css: forbidden CSS import "vue\/styles.css"/,
  },
  {
    name: "a CSS url import",
    importer: "extra.css",
    source: '@import url("vue/styles.css");\n',
    error: /extra\.css: forbidden CSS import "vue\/styles.css"/,
  },
  {
    name: "a framework import in Svelte compiler CSS",
    importer: "Badge.svelte",
    source: '\n<style>@IMPORT "vue/styles.css";</style>\n',
    error: /Badge\.svelte compiled CSS: forbidden CSS import "vue\/styles.css"/,
    target: "svelte",
  },
  {
    name: "a framework CSS import when Svelte injects styles",
    importer: "Badge.svelte",
    source: '\n<svelte:options css="injected" />\n<style>@IMPORT "vue/styles.css";</style>\n',
    error: /Badge\.svelte compiled CSS: forbidden CSS import "vue\/styles.css"/,
    target: "svelte",
  },
  {
    name: "791 B of JS growth below the hard cap",
    importer: "badge.js",
    source: "",
    growth: 791,
    error: /JS growth 791 B raw .* exceeds 512 B/,
    target: "solid",
  },
];

test("packs and checks all four private renderer manifests with disposable Badge fixtures", async (t) => {
  const cache = join(homedir(), ".cache", "ui");
  await mkdir(cache, { recursive: true });
  const scratch = await mkdtemp(join(cache, "renderer-isolation-"));
  try {
    const shared = join(scratch, "shared");
    await buildRendererStyles(shared);
    const resolver = await bundleBadgeResolver();
    await writeFile(join(shared, "resolver.js"), resolver.code);
    for (const target of targetNames) {
      const source = await stageFixture(target, scratch, shared);
      const sizes = await packRenderer(
        target,
        source,
        join(scratch, `packed-${target}`),
        packagesDirectory,
        [resolver],
      );
      t.diagnostic(sizes.join("\n"));
    }
    for (const [index, fixtureCase] of negatives.entries()) {
      const { name, importer, source, error, target = "wc", bundle, growth } = fixtureCase;
      await t.test(`rejects ${name}`, async () => {
        const negative = join(scratch, `negative-${index}`);
        const fixture = join(negative, `ui-${target}`);
        await cp(join(scratch, `ui-${target}`), fixture, { recursive: true });
        const builds: [RendererBuild, ...RendererBuild[]] = [resolver];
        if (bundle) {
          const input = `src/${importer}`;
          await mkdir(join(fixture, "src"));
          await writeFile(join(fixture, input), source);
          const result = await build({
            absWorkingDir: fixture,
            entryPoints: [input],
            nodePaths: [
              join(packagesDirectory, `ui-${target}/node_modules`),
              join(packagesDirectory, "ui/node_modules"),
            ],
            bundle: true,
            format: "esm",
            platform: "browser",
            metafile: true,
            write: false,
          });
          assert.ok(
            Object.values(result.metafile.outputs).every(({ imports }) => imports.length === 0),
            "The bundled dependency fixture must have no external imports.",
          );
          await writeFile(
            join(fixture, "dist", importer),
            result.outputFiles[0].contents,
          );
          builds.push({ workingDirectory: fixture, metafile: result.metafile });
        } else if (growth !== undefined) {
          await padToGrowth(fixture, target, importer, growth);
        } else {
          await appendFile(join(fixture, "dist", importer), source);
        }
        await assert.rejects(
          packRenderer(
            target,
            fixture,
            join(negative, "packed"),
            packagesDirectory,
            builds,
          ),
          (failure: Error) => {
            assert.match(failure.message, error);
            t.diagnostic(failure.message.split("\n").slice(0, 2).join("\n"));
            return true;
          },
        );
      });
    }
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
});
