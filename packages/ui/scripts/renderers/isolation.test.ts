import assert from "node:assert/strict";
import {
  appendFile,
  copyFile,
  cp,
  mkdir,
  mkdtemp,
  rm,
  writeFile,
} from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

import { buildRendererStyles, bundleBadgeResolver } from "./build.ts";
import {
  type RendererTarget,
  rendererTargets,
  targetNames,
} from "./isolation.ts";
import { packRenderer } from "./pack.ts";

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
  return source;
}

const negatives = [
  {
    edge: "runtime",
    importer: "resolver.js",
    source: '\nexport const leaked = () => import("react/jsx-runtime");\n',
    error: /resolver\.js: forbidden runtime import edge "react\/jsx-runtime"/,
  },
  {
    edge: "type-only",
    importer: "badge.d.ts",
    source: '\nexport type Leaked = import("react").ReactNode;\n',
    error: /badge\.d\.ts: forbidden type import edge "react"/,
  },
];

test("packs and checks all four private renderer manifests with disposable Badge fixtures", async (t) => {
  const cache = join(homedir(), ".cache", "ui");
  await mkdir(cache, { recursive: true });
  const scratch = await mkdtemp(join(cache, "renderer-isolation-"));
  try {
    const shared = join(scratch, "shared");
    await buildRendererStyles(shared);
    await writeFile(join(shared, "resolver.js"), await bundleBadgeResolver());
    for (const target of targetNames) {
      const source = await stageFixture(target, scratch, shared);
      const sizes = await packRenderer(
        target,
        source,
        join(scratch, `packed-${target}`),
        packagesDirectory,
      );
      t.diagnostic(sizes.join("\n"));
    }
    for (const { edge, importer, source, error } of negatives) {
      await t.test(
        `rejects a forbidden ${edge} edge in the tarball`,
        async () => {
          const negative = join(scratch, edge);
          const fixture = join(negative, "ui-wc");
          await cp(join(scratch, "ui-wc"), fixture, { recursive: true });
          await appendFile(join(fixture, "dist", importer), source);
          await assert.rejects(
            packRenderer(
              "wc",
              fixture,
              join(negative, "packed"),
              packagesDirectory,
            ),
            error,
          );
          t.diagnostic(`Rejected ${edge} edge in packed ${importer}.`);
        },
      );
    }
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
});
