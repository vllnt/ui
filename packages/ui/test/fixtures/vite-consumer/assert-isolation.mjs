import assert from "node:assert/strict";
import { readFileSync, realpathSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const forbidden = ["next", "ai", "@ai-sdk/react", "@vllnt/ui-core", "three", "@react-three/fiber", ...process.argv.slice(2)];
const entry = realpathSync(fileURLToPath(import.meta.resolve("@vllnt/ui")));
assert.ok(entry.startsWith(process.cwd() + sep), "Packed UI must live inside the isolated consumer.");

for (const parent of [import.meta.url, pathToFileURL(entry)]) {
  const resolve = createRequire(parent).resolve;
  for (const specifier of [...forbidden, "next/link", "next/image", "next/navigation", "@vllnt/ui-core/agent"]) {
    assert.throws(() => resolve(specifier), { code: "MODULE_NOT_FOUND" }, `${specifier} must not resolve in CJS.`);
    assert.throws(
      () => import.meta.resolve(specifier, parent),
      { code: "ERR_MODULE_NOT_FOUND" },
      `${specifier} must not resolve in ESM.`,
    );
  }
}

const lock = readFileSync("pnpm-lock.yaml", "utf8");
const installed = readdirSync("node_modules/.pnpm");
for (const name of forbidden) {
  assert.ok(!lock.includes(`  '${name}@`) && !lock.includes(`  ${name}@`), `${name} is present in the lockfile.`);
  assert.ok(!installed.some((entry) => entry.startsWith(`${name.replace("/", "+")}@`)), `${name} is installed.`);
}
console.log("Vite consumer: no Next, AI SDK, core agent or 3D installs, from app or package.");
