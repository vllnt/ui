import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { delimiter, isAbsolute, join, resolve } from "node:path";

import { archiveRevision, gitIn, stageDependencies, verifyRevision, within } from "./snapshot.ts";

const checkout = gitIn(process.cwd())("rev-parse", "--show-toplevel");
const git = gitIn(checkout);
const sha = verifyRevision(git);
const target = process.argv[2] ?? "react";
const peerModules: Readonly<Record<string, string[]>> = {
  vue: ["packages/ui-vue/node_modules"],
  svelte: ["packages/ui-svelte/node_modules"],
  solid: ["packages/ui-solid/node_modules"],
};
const cache = join(homedir(), ".cache", "ui");
await mkdir(cache, { recursive: true });
const directory = await mkdtemp(join(cache, "renderer-snapshot-"));

try {
  const { root, snapshotSha256 } = await archiveRevision(checkout, sha, directory);
  stageDependencies(checkout, root, peerModules[target] ?? []);
  const run = join(directory, "run");
  await mkdir(run);
  const output = process.env.RENDERER_PARITY_EVIDENCE;
  let evidence = run;
  if (output) {
    await mkdir(output, { recursive: true });
    evidence = await mkdtemp(join(resolve(output), `${sha}-verify-`));
    console.log(`Parity evidence directory: ${evidence}`);
  }

  const ui = join(root, "packages/ui");
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    PATH: (process.env.PATH ?? "").split(delimiter)
      .filter((path) => isAbsolute(path) && !within(checkout, path)).join(delimiter),
    PWD: ui,
    INIT_CWD: ui,
    TMPDIR: run,
    NODE_COMPILE_CACHE: join(run, "node-cache"),
    pnpm_config_verify_deps_before_run: "warn",
  };
  // Don't let Node or tsx preload modules or configuration from the live checkout.
  delete env.NODE_PATH;
  delete env.NODE_OPTIONS;
  delete env.TSX_TSCONFIG_PATH;
  execFileSync(process.execPath, [
    "--import", "tsx", "scripts/renderers/parity/main.ts", "verify",
    sha, snapshotSha256, run, evidence, target,
  ], { cwd: ui, env, stdio: "inherit" });

  const report = await readFile(join(run, "result.json"), "utf8");
  verifyRevision(git, sha);
  if (output) await writeFile(join(evidence, "result.json"), report);
  console.log(`Renderer parity result ${JSON.stringify(JSON.parse(report))}`);
} finally {
  await rm(directory, { recursive: true, force: true });
}
