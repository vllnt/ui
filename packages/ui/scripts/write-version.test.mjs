import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./write-version.mjs", import.meta.url));
const A = "a".repeat(40);
const B = "b".repeat(40);

// Hooks export GIT_DIR and friends; a child git must never see them. The ceiling keeps
// a scratch directory from finding a repository above it.
const environment = (scratch, extra = {}) => ({
  ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_") && key !== "SOURCE_COMMIT")),
  GIT_CEILING_DIRECTORIES: dirname(scratch),
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
  ...extra,
});

/** A scratch directory holding a built-looking `storybook-static`; removed after the test. */
const scratchDirectory = (t) => {
  const scratch = mkdtempSync(join(tmpdir(), "write-version-"));
  t.after(() => rmSync(scratch, { force: true, recursive: true }));
  mkdirSync(join(scratch, "storybook-static"));
  return scratch;
};

/** Makes `scratch` a git repository with one commit and returns that commit's sha. */
const commit = (scratch) => {
  const git = (...args) =>
    execFileSync("git", ["-c", "user.name=test", "-c", "user.email=test", "-c", "commit.gpgsign=false", ...args], {
      cwd: scratch,
      encoding: "utf8",
      env: environment(scratch),
    }).trim();
  git("init", "-q");
  git("commit", "-q", "--allow-empty", "-m", "init");
  return git("rev-parse", "HEAD");
};

const run = (scratch, sourceCommit, ...args) =>
  spawnSync(process.execPath, [script, ...args], {
    cwd: scratch,
    encoding: "utf8",
    env: environment(scratch, sourceCommit === undefined ? {} : { SOURCE_COMMIT: sourceCommit }),
  });

const versionFile = (scratch) => join(scratch, "storybook-static", "version.json");

test("SOURCE_COMMIT wins over git and the file is exactly the commit object", (t) => {
  const scratch = scratchDirectory(t);
  assert.notEqual(commit(scratch), A);
  const result = run(scratch, A);
  assert.equal(result.status, 0, result.stderr);
  const body = readFileSync(versionFile(scratch), "utf8");
  assert.equal(body, `{"commit":"${A}"}`);
  assert.ok(Buffer.byteLength(body) < 4096);
});

test("SOURCE_COMMIT is trimmed and written in lower case", (t) => {
  const scratch = scratchDirectory(t);
  const result = run(scratch, `  ${"AB".repeat(20)}\n`);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readFileSync(versionFile(scratch), "utf8"), `{"commit":"${"ab".repeat(20)}"}`);
});

test("falls back to git rev-parse HEAD when SOURCE_COMMIT is unset", (t) => {
  const scratch = scratchDirectory(t);
  const head = commit(scratch);
  const result = run(scratch, undefined);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readFileSync(versionFile(scratch), "utf8"), `{"commit":"${head}"}`);
});

for (const invalid of ["", "abc1234", "z".repeat(40), `${A}0`]) {
  test(`falls back to git when SOURCE_COMMIT is ${JSON.stringify(invalid)}`, (t) => {
    const scratch = scratchDirectory(t);
    const head = commit(scratch);
    const result = run(scratch, invalid);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(readFileSync(versionFile(scratch), "utf8"), `{"commit":"${head}"}`);
  });
}

for (const invalid of [undefined, "", "abc1234", B.replace("b", "g")]) {
  test(`fails and writes nothing when SOURCE_COMMIT is ${JSON.stringify(invalid)} and there is no git checkout`, (t) => {
    const scratch = scratchDirectory(t);
    const result = run(scratch, invalid);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /SOURCE_COMMIT/);
    assert.equal(existsSync(versionFile(scratch)), false);
  });
}

test("fails with a clear error when the output directory does not exist", (t) => {
  const scratch = scratchDirectory(t);
  const result = run(scratch, A, "missing-output");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /missing-output does not exist: run the build first/);
});

test("writes into the directory given as the argument", (t) => {
  const scratch = scratchDirectory(t);
  mkdirSync(join(scratch, "elsewhere"));
  const result = run(scratch, A, "elsewhere");
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readFileSync(join(scratch, "elsewhere", "version.json"), "utf8"), `{"commit":"${A}"}`);
});

// The image has no .git, so SOURCE_COMMIT must reach the script as an env var, and the
// script must run on the built output. Declaring it after the build keeps that layer cached.
test("the Storybook Dockerfile passes SOURCE_COMMIT to write-version.mjs after the build", () => {
  const dockerfile = readFileSync(new URL("../../../apps/storybook/Dockerfile", import.meta.url), "utf8")
    .split("\n")
    .filter((line) => !/^\s*#/.test(line))
    .join("\n");
  const steps = ["build-storybook", "ARG SOURCE_COMMIT=", "ENV SOURCE_COMMIT=$SOURCE_COMMIT", "scripts/write-version.mjs packages/ui/storybook-static"];
  const positions = steps.map((step) => dockerfile.indexOf(step));
  assert.ok(positions.every((position) => position >= 0), `Dockerfile is missing one of: ${steps.join(" | ")}`);
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b), `Dockerfile must run these in order: ${steps.join(" -> ")}`);
});
