import { spawnSync } from "node:child_process";
import { join } from "node:path";

const [command, target, ...extra] = process.argv.slice(2);
const isTestTarget = target === "model" || target === "styles";

if (command !== "test" || !isTestTarget || extra.length > 0) {
  const received = process.argv.slice(2).join(" ") || "no command";
  console.error(
    `Unsupported renderer command (${received}). Usage: pnpm renderers test <model|styles>`,
  );
  process.exitCode = 1;
} else {
  const result = spawnSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "--test",
      join(import.meta.dirname, `${target}.test.ts`),
    ],
    { stdio: "inherit" },
  );
  if (result.error) console.error(result.error.message);
  process.exitCode = result.status ?? 1;
}
