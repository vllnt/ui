/**
 * Writes the files each component definition generates (see `lib/component-definition.ts`).
 *
 * Usage: pnpm -F @vllnt/ui definitions:generate [--check]
 *
 *   --check  write nothing; list the generated files that differ from their definition and exit 1.
 */

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { findDefinitionFiles, generateFromDefinition } from "./lib/definition-generator.ts";

const packageDirectory = join(dirname(fileURLToPath(import.meta.url)), "..");
const check = process.argv.includes("--check");
const stale: string[] = [];

for (const file of findDefinitionFiles(join(packageDirectory, "src/components"))) {
  for (const { content, path } of await generateFromDefinition(file)) {
    // Compare without \r, so a CRLF checkout (Windows autocrlf) is not reported as stale.
    const current = existsSync(path) ? readFileSync(path, "utf8").replaceAll("\r", "") : undefined;
    if (current === content) continue;
    stale.push(relative(packageDirectory, path));
    if (!check) writeFileSync(path, content);
  }
}

if (check && stale.length > 0) {
  console.error(
    `Generated files differ from their definition:\n${stale.map((path) => `  ${path}`).join("\n")}\n` +
      "Do not edit them by hand. Change the definition, then run: pnpm -F @vllnt/ui definitions:generate",
  );
  process.exit(1);
}
console.log(check ? "Generated files match their definitions." : `Wrote ${stale.length} generated file(s).`);
