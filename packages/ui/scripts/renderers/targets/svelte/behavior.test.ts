import { copyFile, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

import { build } from "esbuild";
import { chromium } from "playwright";

import { loadSvelteCompiler, svelteBundlePlugin } from "../../isolation.ts";
import { serve } from "../../parity/serve.ts";
import { checkSvelteBehavior } from "./behavior.ts";
import { bundleSvelte, sveltePeer } from "./build.ts";

const ui = resolve(import.meta.dirname, "../../../..");
const fixtures = join(ui, "test/fixtures/renderers/svelte");
const page = '<!doctype html><link rel="icon" href="data:,"><main></main><script type="module" src="adapter.js"></script>';

test("the Svelte behavior check passes in Chromium against the bundled renderer and the parity adapter", async () => {
  const cache = join(homedir(), ".cache/ui");
  await mkdir(cache, { recursive: true });
  const directory = await mkdtemp(join(cache, "svelte-behavior-test-"));
  try {
    const { source } = await bundleSvelte(directory);
    await mkdir(join(source, "node_modules"));
    await symlink(await sveltePeer(), join(source, "node_modules/svelte"), "dir");
    const consumer = join(directory, "consumer");
    await mkdir(consumer);
    await writeFile(join(consumer, "index.html"), page);
    for (const name of ["adapter.ts", "Behavior.svelte", "Host.svelte"]) await copyFile(join(fixtures, name), join(source, name));
    await build({
      absWorkingDir: source,
      entryPoints: ["adapter.ts"],
      outfile: join(consumer, "adapter.js"),
      alias: { "@vllnt/ui-svelte": join(source, "dist/index.js") },
      bundle: true,
      minify: true,
      format: "esm",
      platform: "browser",
      define: { "process.env.NODE_ENV": '"production"' },
      plugins: [svelteBundlePlugin(loadSvelteCompiler(resolve(ui, "..")))],
    });
    const server = await serve(consumer);
    try {
      const browser = await chromium.launch({ channel: "chromium" });
      try {
        await checkSvelteBehavior(browser, server.url);
      } finally {
        await browser.close();
      }
    } finally {
      await server.close();
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
