import { mkdtemp, rm } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

import { generation } from "./generate.ts";

const command = process.argv[2];
if (command === "generate" || command === "check") {
  await generation(command === "check");
} else if (command === "measure" || command === "pack") {
  const directory = await mkdtemp(join(homedir(), ".cache/ui/svelte-package-"));
  try {
    const { measureSvelte, packSvelte } = await import("./build.ts");
    if (command === "measure") await measureSvelte(directory);
    else await packSvelte(directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
} else {
  throw new Error(`Unknown Svelte command ${command}`);
}
