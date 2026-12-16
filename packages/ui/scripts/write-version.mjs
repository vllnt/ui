/**
 * Writes `<outDir>/version.json` as `{"commit":"<40-hex sha>"}` so a deploy can
 * prove which commit a static build came from.
 *
 * The commit is `SOURCE_COMMIT` when it holds 40 hex characters, otherwise
 * `git rev-parse HEAD`. With neither, the script fails instead of writing a guess.
 *
 * Usage: node scripts/write-version.mjs [outDir]   (outDir defaults to storybook-static)
 */

import { execFileSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const sha = /^[0-9a-f]{40}$/i;

function gitHead() {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
}

function resolveCommit() {
  const fromEnvironment = (process.env.SOURCE_COMMIT ?? "").trim();
  if (sha.test(fromEnvironment)) return fromEnvironment.toLowerCase();

  const fromGit = gitHead();
  if (sha.test(fromGit)) return fromGit.toLowerCase();

  throw new Error(
    "cannot tell which commit this is: set SOURCE_COMMIT to a 40-character hex sha, or build inside a git checkout",
  );
}

try {
  const outDirectory = resolve(process.argv[2] ?? "storybook-static");
  if (!existsSync(outDirectory)) {
    throw new Error(`${outDirectory} does not exist: run the build first`);
  }
  const file = join(outDirectory, "version.json");
  writeFileSync(file, JSON.stringify({ commit: resolveCommit() }));
  console.log(`write-version: wrote ${file}`);
} catch (error) {
  console.error(`write-version: ${error.message}`);
  process.exitCode = 1;
}
