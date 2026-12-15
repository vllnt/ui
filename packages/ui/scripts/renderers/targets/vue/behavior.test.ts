import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

import { build } from "esbuild";
import { chromium } from "playwright";

import { serve } from "../../parity/serve.ts";
import { checkVueBehavior } from "./behavior.ts";
import { browserDefine, bundleVue } from "./build.ts";

const ui = resolve(import.meta.dirname, "../../../..");
const page = '<!doctype html><link rel="icon" href="data:,"><main></main><script type="module" src="adapter.js"></script>';

test("the Vue behavior check passes in Chromium against the bundled renderer and the parity adapter", async () => {
  const cache = join(homedir(), ".cache/ui");
  await mkdir(cache, { recursive: true });
  const directory = await mkdtemp(join(cache, "vue-behavior-test-"));
  try {
    const { source } = await bundleVue(directory);
    const consumer = join(directory, "consumer");
    await mkdir(consumer);
    await writeFile(join(consumer, "index.html"), page);
    await copyFile(join(ui, "test/fixtures/renderers/vue/adapter.ts"), join(source, "adapter.ts"));
    await build({
      absWorkingDir: source,
      entryPoints: ["adapter.ts"],
      outfile: join(consumer, "adapter.js"),
      alias: { "@vllnt/ui-vue": join(source, "dist/index.js") },
      bundle: true,
      minify: true,
      format: "esm",
      platform: "browser",
      define: browserDefine,
    });
    const server = await serve(consumer);
    try {
      const browser = await chromium.launch({ channel: "chromium" });
      try {
        await checkVueBehavior(browser, server.url);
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
