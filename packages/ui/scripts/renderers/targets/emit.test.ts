import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { emit } from "./emit.ts";

const header = "// Generated.\n";
const files = new Map([["a.ts", "export const a = 1;\n"], ["b.ts", "export const b = 2;\n"]]);

async function scratch(run: (directory: string) => Promise<void>) {
  const cache = join(homedir(), ".cache/ui");
  await mkdir(cache, { recursive: true });
  const directory = await mkdtemp(join(cache, "emit-test-"));
  try {
    await run(directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

test("writes every file under the header, and the check then passes", async () => {
  await scratch(async (parent) => {
    const directory = join(parent, "generated");
    await emit(directory, files, header, "Vue", false);
    assert.equal(await readFile(join(directory, "a.ts"), "utf8"), `${header}export const a = 1;\n`);
    await emit(directory, files, header, "Vue", true);
  });
});

test("the check names the file that drifted", async () => {
  await scratch(async (parent) => {
    const directory = join(parent, "generated");
    await emit(directory, files, header, "Vue", false);
    await writeFile(join(directory, "b.ts"), "export const b = 3;\n");
    await assert.rejects(emit(directory, files, header, "Vue", true), /Vue generation drift in b\.ts/);
  });
});

test("a file the generator does not own fails both modes", async () => {
  await scratch(async (parent) => {
    const directory = join(parent, "generated");
    await emit(directory, files, header, "Vue", false);
    await writeFile(join(directory, "stray.ts"), "");
    await assert.rejects(emit(directory, files, header, "Vue", true), /Unexpected Vue generated files/);
    await assert.rejects(emit(directory, files, header, "Vue", false), /Unexpected Vue generated files/);
  });
});

test("the check never creates a missing directory", async () => {
  await scratch(async (parent) => {
    const directory = join(parent, "generated");
    await assert.rejects(emit(directory, files, header, "Vue", true));
    assert.equal(existsSync(directory), false);
  });
});
