import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { measureRendererEntry } from "../../size.ts";
import { bundleVue } from "./build.ts";

test("each Vue entry stays within its recorded JS baseline", async () => {
  const cache = join(homedir(), ".cache/ui");
  await mkdir(cache, { recursive: true });
  const directory = await mkdtemp(join(cache, "vue-size-test-"));
  try {
    const { source } = await bundleVue(directory);
    for (const entry of ["./dist/index.js", "./dist/badge.js", "./dist/button.js", "./dist/heading.js"]) {
      const report = await measureRendererEntry(source, entry, `@vllnt/ui-vue ${entry}`, "vue", []);
      assert.match(report, /B raw \//);
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
