import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

import { build } from "esbuild";
import { chromium } from "playwright";

import { serve } from "../../parity/serve.ts";
import { checkSolidBehavior } from "./behavior.ts";
import { bundleSolid, solidJsxPlugin } from "./build.ts";

const ui = resolve(import.meta.dirname, "../../../..");
const fixtures = join(ui, "test/fixtures/renderers/solid");
const page = '<!doctype html><link rel="icon" href="data:,"><main></main><script type="module" src="adapter.js"></script>';

test("the Solid behavior check passes in Chromium against the bundled renderer and the parity adapter", async () => {
  const cache = join(homedir(), ".cache/ui");
  await mkdir(cache, { recursive: true });
  const directory = await mkdtemp(join(cache, "solid-behavior-test-"));
  try {
    const { source } = await bundleSolid(directory);
    const consumer = join(directory, "consumer");
    await mkdir(consumer);
    await writeFile(join(consumer, "index.html"), page);
    for (const name of ["adapter.ts", "Behavior.tsx", "Host.tsx"]) await copyFile(join(fixtures, name), join(source, name));
    await build({
      absWorkingDir: source,
      entryPoints: ["adapter.ts"],
      outfile: join(consumer, "adapter.js"),
      alias: { "@vllnt/ui-solid": join(source, "dist/index.js") },
      bundle: true,
      minify: true,
      format: "esm",
      platform: "browser",
      conditions: ["browser"],
      define: { "process.env.NODE_ENV": '"production"' },
      plugins: [solidJsxPlugin()],
    });
    const server = await serve(consumer);
    try {
      const browser = await chromium.launch({ channel: "chromium" });
      try {
        await checkSolidBehavior(browser, server.url);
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
