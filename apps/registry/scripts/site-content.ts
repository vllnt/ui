/**
 * `pnpm site:content <outDir> [--archive <dir>]`
 *
 * Runs `registry:build`, then writes the build-time content the external site
 * reads (docs/site-content.md) into <outDir> with its manifest.json. With
 * --archive it also packs ui-site-content-<version>.tar.gz and its .sha256
 * into <dir>. Relative paths resolve from the repository root.
 *
 * SOURCE_DATE_EPOCH is set to the commit time, so the build stamps a fixed
 * generatedAt and the same commit always gives the same archive bytes.
 */

import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { emitSiteContent, packSiteContent } from "../lib/site-content";

const registryRoot = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const repoRoot = path.join(registryRoot, "..", "..");

const [outArgument, flag, archiveArgument, ...extra] = process.argv.slice(2);
if (
  !outArgument ||
  outArgument.startsWith("-") ||
  extra.length > 0 ||
  (flag !== undefined && (flag !== "--archive" || !archiveArgument))
) {
  console.error("Usage: pnpm site:content <outDir> [--archive <dir>]");
  process.exit(2);
}

const git = (...arguments_: string[]): string =>
  execFileSync("git", arguments_, { cwd: repoRoot, encoding: "utf8" }).trim();

const commit = git("rev-parse", "HEAD");
const commitTime = Number(git("log", "-1", "--format=%ct", "HEAD"));

execFileSync("pnpm", ["registry:build"], {
  cwd: registryRoot,
  env: { ...process.env, SOURCE_DATE_EPOCH: String(commitTime) },
  stdio: "inherit",
});

const outDirectory = path.resolve(repoRoot, outArgument);
const manifest = emitSiteContent({ commit, outDirectory, repoRoot });
console.info(
  `Site content: ${String(manifest.files.length)} files for @vllnt/ui ${manifest.packages["@vllnt/ui"]} (${commit}) in ${outDirectory}`,
);

if (archiveArgument) {
  const archiveDirectory = path.resolve(repoRoot, archiveArgument);
  const { archive, sha256 } = packSiteContent(
    outDirectory,
    archiveDirectory,
    commitTime,
  );
  console.info(`Archive: ${archive} (sha256 ${sha256})`);
}
