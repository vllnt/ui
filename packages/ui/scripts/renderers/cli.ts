import { spawnSync } from "node:child_process";
import { join } from "node:path";

const [command, target, ...extra] = process.argv.slice(2);
const test = command === "test";
let args: string[] | undefined;
if (extra.length === 0) {
  if (test && (target === "model" || target === "styles" || target === "manifests" || target === "isolation")) {
    args = ["--test", join(import.meta.dirname, `${target}.test.ts`)];
  } else if (test && target === "parity") {
    args = [join(import.meta.dirname, "parity/main.ts"), command];
  } else if (command === "verify" && target === "react") {
    args = [join(import.meta.dirname, "parity/verify.ts")];
  }
}

if (!args) {
  const received = process.argv.slice(2).join(" ") || "no command";
  console.error(
    `Unsupported renderer command (${received}). Usage: pnpm renderers test <model|styles|manifests|isolation|parity> or pnpm renderers verify react`,
  );
  process.exitCode = 1;
} else {
  const env = { ...process.env };
  if (target === "react" || target === "parity") delete env.NODE_PATH;
  const result = spawnSync(process.execPath, ["--import", "tsx", ...args], { env, stdio: "inherit" });
  if (result.error) console.error(result.error.message);
  process.exitCode = result.status ?? 1;
}
