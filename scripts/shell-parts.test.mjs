import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { SHELL_PART_DIRS } from "../packages/ui/scripts/lib/shell-parts.ts";

const GUARD = fileURLToPath(new URL("../packages/ui/src/components/shell-brand-guard.test.ts", import.meta.url));

test("the generator's shell folders are the ones shell-brand-guard.test.ts scans", () => {
  const source = readFileSync(GUARD, "utf8");
  const listed = source.slice(source.indexOf("const SHELL_PATHS"), source.indexOf("] as const"));
  const folders = [...listed.matchAll(/"components\/([^"]+)"/g)].map((match) => match[1]);
  assert.ok(folders.length > 5, "the guard's SHELL_PATHS list was not found");
  assert.deepEqual([...SHELL_PART_DIRS].sort(), folders.sort());
});
