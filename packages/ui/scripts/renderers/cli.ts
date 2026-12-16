import { spawnSync } from "node:child_process";
import { join } from "node:path";

const [command, target, ...extra] = process.argv.slice(2);
const test = command === "test";
const generated = ["wc", "vue", "svelte", "solid"];
let args: string[] | undefined;
if (extra.length === 0) {
  if (test && (target === "model" || target === "styles" || target === "manifests" || target === "isolation")) {
    args = ["--test", join(import.meta.dirname, `${target}.test.ts`)];
  } else if (test && target === "vue") {
    args = ["--test", ...["emit.test.ts", "vue/generate.test.ts", "vue/dom.test.ts", "vue/size.test.ts", "vue/behavior.test.ts"].map((file) => join(import.meta.dirname, "targets", file))];
  } else if (test && target === "svelte") {
    args = ["--test", ...["emit.test.ts", "svelte/generate.test.ts", "svelte/merge-props.test.ts", "svelte/dom.test.ts", "svelte/size.test.ts", "svelte/behavior.test.ts"].map((file) => join(import.meta.dirname, "targets", file))];
  } else if (test && target === "solid") {
    args = ["--test", ...["emit.test.ts", "solid/generate.test.ts", "solid/dom.test.ts", "solid/size.test.ts", "solid/behavior.test.ts"].map((file) => join(import.meta.dirname, "targets", file))];
  } else if (test && target === "parity") {
    args = [join(import.meta.dirname, "parity/main.ts"), command];
  } else if (command === "verify" && (target === "react" || (target && generated.includes(target)))) {
    args = [join(import.meta.dirname, "parity/verify.ts"), target];
  } else if (target && generated.includes(target) && (command === "generate" || command === "check" || command === "measure" || command === "pack")) {
    args = [join(import.meta.dirname, `targets/${target}/command.ts`), command];
  }
}

if (!args) {
  const received = process.argv.slice(2).join(" ") || "no command";
  console.error(
    `Unsupported renderer command (${received}). Usage: pnpm renderers test <model|styles|manifests|isolation|vue|svelte|solid|parity>, verify <react|wc|vue|svelte|solid>, or <generate|check|measure|pack> <wc|vue|svelte|solid>`,
  );
  process.exitCode = 1;
} else {
  const env = { ...process.env };
  if (target === "react" || target === "parity" || (target && generated.includes(target))) delete env.NODE_PATH;
  const result = spawnSync(process.execPath, ["--import", "tsx", ...args], { env, stdio: "inherit" });
  if (result.error) console.error(result.error.message);
  process.exitCode = result.status ?? 1;
}
