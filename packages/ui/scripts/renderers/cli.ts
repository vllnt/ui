import { spawnSync } from "node:child_process";
import { join } from "node:path";

const [command, target, ...extra] = process.argv.slice(2);
const test = command === "test";
let args: string[] | undefined;
if (extra.length === 0) {
  if (test && (target === "model" || target === "styles" || target === "manifests" || target === "isolation")) {
    args = ["--test", join(import.meta.dirname, `${target}.test.ts`)];
  } else if (test && target === "vue") {
    args = ["--test", ...["emit.test.ts", "vue/generate.test.ts", "vue/dom.test.ts"].map((file) => join(import.meta.dirname, "targets", file))];
  } else if (test && target === "parity") {
    args = [join(import.meta.dirname, "parity/main.ts"), command];
  } else if (command === "verify" && (target === "react" || target === "wc")) {
    args = [join(import.meta.dirname, "parity/verify.ts"), target];
  } else if (target === "wc" && (command === "generate" || command === "check" || command === "measure" || command === "pack")) {
    args = [join(import.meta.dirname, "targets/wc/command.ts"), command];
  } else if (target === "vue" && (command === "generate" || command === "check")) {
    args = [join(import.meta.dirname, "targets/vue/command.ts"), command];
  }
}

if (!args) {
  const received = process.argv.slice(2).join(" ") || "no command";
  console.error(
    `Unsupported renderer command (${received}). Usage: pnpm renderers test <model|styles|manifests|isolation|vue|parity>, verify <react|wc>, <generate|check|measure|pack> wc, or <generate|check> vue`,
  );
  process.exitCode = 1;
} else {
  const env = { ...process.env };
  if (target === "react" || target === "parity" || target === "wc" || target === "vue") delete env.NODE_PATH;
  const result = spawnSync(process.execPath, ["--import", "tsx", ...args], { env, stdio: "inherit" });
  if (result.error) console.error(result.error.message);
  process.exitCode = result.status ?? 1;
}
