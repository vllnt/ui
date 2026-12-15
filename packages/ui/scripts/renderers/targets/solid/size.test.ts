import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { measureRendererEntry } from "../../size.ts";
import { bundleSolid } from "./build.ts";

test("each Solid entry stays within its recorded JS baseline", async () => {
  const cache = join(homedir(), ".cache/ui");
  await mkdir(cache, { recursive: true });
  const directory = await mkdtemp(join(cache, "solid-size-test-"));
  try {
    const { source } = await bundleSolid(directory);
    for (const entry of ["./dist/index.js", "./dist/badge.js"]) {
      const report = await measureRendererEntry(source, entry, `@vllnt/ui-solid ${entry}`, "solid-js", []);
      assert.match(report, /B raw \//);
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
