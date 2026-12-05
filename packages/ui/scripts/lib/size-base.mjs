/**
 * Finds main's size for the per-PR delta (scripts/check-size.mjs).
 *
 * 1. The base commit. In a pull_request run, GitHub checks out a merge commit
 *    whose first parent is the main commit the PR is tested against. Locally
 *    it is `git merge-base HEAD origin/main`. A CI push run (main itself) has
 *    no base.
 * 2. Main's record of exactly that commit: the `size-report-<sha>` artifact
 *    that the CI run on each main push uploads (Web Quality Gates, build and
 *    package; never the latest artifact, which can be another commit),
 *    fetched with the `gh` CLI (GH_TOKEN in CI, your login locally).
 * 3. In CI only, when that record is missing (main's run not finished, failed,
 *    expired, or a base that is not on main), build the base commit in a
 *    second worktree and measure it with this script.
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";

import { pickRecordArtifact } from "./size-delta.mjs";

const repositoryRoot = resolve(import.meta.dirname, "../../../..");

function run(command, arguments_, options = {}) {
  const result = spawnSync(command, arguments_, {
    cwd: repositoryRoot,
    encoding: "utf8",
    ...options,
  });
  if (result.status !== 0) {
    const output = `${result.stderr ?? ""}${result.stdout ?? ""}`.trim();
    throw new Error(
      `${command} ${arguments_.join(" ")} failed${output ? `: ${output.split("\n").slice(-5).join(" ")}` : ""}`,
    );
  }
  return result.stdout.trim();
}

/** The main commit to compare with, or null when there is none. */
export function baseCommit() {
  const parents = run("git", ["cat-file", "-p", "HEAD"])
    .split("\n")
    .filter((line) => line.startsWith("parent "))
    .map((line) => line.slice("parent ".length));
  if (process.env.GITHUB_ACTIONS === "true") {
    return parents.length === 2 ? parents[0] : null;
  }
  try {
    return run("git", ["merge-base", "HEAD", "origin/main"]);
  } catch {
    return null;
  }
}

/** The branch name used to suggest an allowance file name. */
export function branchName() {
  if (process.env.GITHUB_HEAD_REF) return process.env.GITHUB_HEAD_REF;
  try {
    return run("git", ["branch", "--show-current"]);
  } catch {
    return "";
  }
}

/** Downloads main's size record for `sha`; returns it, or throws why not. */
export function downloadRecord(sha, workDirectory) {
  const name = `size-report-${sha}`;
  const repository = process.env.GITHUB_REPOSITORY ?? "{owner}/{repo}";
  const { artifacts } = JSON.parse(
    run("gh", [
      "api",
      `repos/${repository}/actions/artifacts?name=${name}&per_page=100`,
    ]),
  );
  const artifact = pickRecordArtifact(artifacts, sha);
  if (!artifact)
    throw new Error(
      `no ${name} artifact from a main run on that commit yet (main's CI run for it has not finished, failed or skipped the web lane)`,
    );
  const runId = String(artifact.workflow_run.id);
  const directory = join(workDirectory, "record");
  run("gh", [
    "run",
    "download",
    runId,
    "--name",
    name,
    "--dir",
    directory,
    ...(process.env.GITHUB_REPOSITORY
      ? ["--repo", process.env.GITHUB_REPOSITORY]
      : []),
  ]);
  return JSON.parse(readFileSync(join(directory, "size-report.json"), "utf8"));
}

/**
 * Checks out `sha` in a temporary worktree, installs and builds @vllnt/ui
 * there, and calls `measure(packageDirectory)` on it. CI only: it is a full
 * install and build.
 */
export async function measureBaseBuild(sha, measure) {
  const parent = process.env.RUNNER_TEMP ?? repositoryRoot;
  const directory = mkdtempSync(join(parent, "size-base-"));
  const quiet = { stdio: ["ignore", "pipe", "pipe"] };
  // The base commit's install and build scripts get no GitHub token.
  const environment = { ...process.env };
  delete environment.GH_TOKEN;
  delete environment.GITHUB_TOKEN;
  const isolated = { ...quiet, cwd: directory, env: environment };
  try {
    run("git", ["fetch", "--no-tags", "--depth=1", "origin", sha], quiet);
    run("git", ["worktree", "add", "--detach", directory, sha], quiet);
    run("pnpm", ["install", "--frozen-lockfile"], isolated);
    run(
      "pnpm",
      ["turbo", "build", "--concurrency=2", "--filter=@vllnt/ui..."],
      isolated,
    );
    const packageDirectory = join(directory, "packages/ui");
    if (!existsSync(join(packageDirectory, "dist/index.js"))) {
      throw new Error(`the build of ${sha} wrote no packages/ui/dist/index.js`);
    }
    return await measure(packageDirectory);
  } finally {
    spawnSync("git", ["worktree", "remove", "--force", directory], {
      cwd: repositoryRoot,
    });
    rmSync(directory, { force: true, recursive: true });
  }
}
