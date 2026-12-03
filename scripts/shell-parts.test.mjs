import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { SHELL_PART_DIRS } from "../packages/ui/scripts/lib/shell-parts.ts";

const COMPONENTS = fileURLToPath(new URL("../packages/ui/src/components", import.meta.url));
const GUARD = join(COMPONENTS, "shell-brand-guard.test.ts");

test("the generator's shell folders are the ones shell-brand-guard.test.ts scans", () => {
  const pattern = /const SHELL_DIR = \/(.+)\/;/.exec(readFileSync(GUARD, "utf8"))?.[1];
  assert.ok(pattern, "the guard's SHELL_DIR pattern was not found");
  const shellDir = new RegExp(pattern);
  const folders = readdirSync(COMPONENTS, { withFileTypes: true })
    .filter((level) => level.isDirectory())
    .flatMap((level) =>
      readdirSync(join(COMPONENTS, level.name), { withFileTypes: true })
        .filter((part) => part.isDirectory() && shellDir.test(part.name))
        .map((part) => `${level.name}/${part.name}`),
    );
  assert.ok(folders.length > 5, "no folder matched the guard's SHELL_DIR pattern");
  assert.deepEqual([...SHELL_PART_DIRS].sort(), folders.sort());
});
