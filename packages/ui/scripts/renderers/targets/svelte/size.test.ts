import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { measureRendererEntry } from "../../size.ts";
import { bundleSvelte, svelteProbe } from "./build.ts";

test("each Svelte entry stays within its recorded JS baseline", async () => {
  const cache = join(homedir(), ".cache/ui");
  await mkdir(cache, { recursive: true });
  const directory = await mkdtemp(join(cache, "svelte-size-test-"));
  try {
    const { source } = await bundleSvelte(directory);
    const { plugins } = svelteProbe();
    for (const entry of ["./dist/index.js", "./dist/Badge.svelte"]) {
      const report = await measureRendererEntry(source, entry, `@vllnt/ui-svelte ${entry}`, "svelte", plugins);
      assert.match(report, /B raw \//);
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
