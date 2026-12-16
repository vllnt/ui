import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { checkEnv, findRootScriptTests, findScanTests, installProblem, planChecks, trackedChanges } from "./preflight.mjs";

// Run from a git hook, GIT_DIR points at this repository; the temp repos below must not see it.
for (const key of Object.keys(process.env)) if (key.startsWith("GIT_")) delete process.env[key];

const fake = {
  exists: (path) => !path.includes("deleted"),
  rootScriptTests: () => [
    { imports: ["scripts/release-guard.mjs"], path: "scripts/release-guard.test.mjs", readsUiSrc: false },
    { imports: [], path: "scripts/docs-wording.test.mjs", readsUiSrc: true },
    { imports: [], path: "scripts/agent-docs.test.mjs", readsUiSrc: false },
  ],
  scanTests: (dir) => (dir === "packages/ui/src" ? ["packages/ui/src/components/shell-brand-guard.test.ts"] : []),
  scripts: () => ({ "check:atomic": "atomic", "check:use-client": "use-client", "components:verify-mdx": "verify-mdx", "definitions:check": "defs", "i18n:check": "i18n", "test:once": "vitest run", typecheck: "tsc" }),
};
const ids = (files) => planChecks(files, fake).map((check) => check.id);

test("a docs-only change runs nothing", () => {
  assert.deepEqual(ids(["README.md", "docs/agents/RULES.md"]), []);
});

test("a new story runs registry drift, integrity, the guards and related tests, never a build", () => {
  const checks = planChecks(["packages/ui/src/components/atoms/badge/badge.stories.tsx"], fake);
  assert.deepEqual(checks.map((check) => check.id), [
    "registry-drift",
    "registry-integrity",
    "atomic-ui",
    "verify-stories",
    "use-client",
    "definitions",
    "eslint:packages/ui",
    "tsc:packages/ui",
    "test:packages/ui",
    "repo-checks",
  ]);
  const ui = checks.find((check) => check.id === "test:packages/ui");
  assert.match(ui.steps[0].run, /^vitest related --run --passWithNoTests src\/components\/atoms\/badge\/badge\.stories\.tsx src\/components\/shell-brand-guard\.test\.ts$/);
  const commands = checks.flatMap((check) => check.steps.map((step) => step.run)).join("\n");
  assert.doesNotMatch(commands, /\b(?:turbo|tsup|next build|build-storybook|test-storybook|playwright|registry:build)\b|vitest run(?! related)/);
  for (const check of checks) assert.ok(check.fix.length > 0, `${check.id} has no fix command`);
});

test("root script tests run when they or their imports change, or when they read changed ui source", () => {
  const run = (files) => planChecks(files, fake).find((check) => check.id === "repo-checks")?.steps[0].run;
  assert.equal(run(["scripts/release-guard.mjs"]), "node --test scripts/release-guard.test.mjs");
  assert.equal(run(["packages/ui/src/components/atoms/badge/badge.mdx"]), "node --test scripts/docs-wording.test.mjs");
  assert.equal(run(["apps/registry/app/page.tsx"]), undefined);
  assert.equal(run([".github/workflows/publish.yml"]), "node --test scripts/release-guard.test.mjs scripts/agent-docs.test.mjs");
  assert.equal(run(["packages/ui/package.json"]), "node --test scripts/release-guard.test.mjs scripts/agent-docs.test.mjs");
});

test("a Storybook config change typechecks tsconfig.storybook.json", () => {
  assert.ok(ids(["packages/ui/.storybook/preview.ts"]).includes("tsc:packages/ui/.storybook"));
  assert.ok(!ids(["packages/ui/src/lib/cx.ts"]).includes("tsc:packages/ui/.storybook"));
});

test("checks run without git's hook variables, so a temp repo never reaches this one", () => {
  assert.deepEqual(checkEnv({ GIT_DIR: "/repo/.git", GIT_INDEX_FILE: "i", HOME: "/h", PATH: "/bin" }), { HOME: "/h", PATH: "/bin" });
});

function tempDir(t) {
  const dir = mkdtempSync(join(tmpdir(), "preflight-test-"));
  t.after(() => rmSync(dir, { force: true, recursive: true }));
  return dir;
}

test("a staged but uncommitted file counts as differing from HEAD (a push would not send it)", (t) => {
  const repo = tempDir(t);
  const git = (...args) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@users.noreply.github.com", ...args], { cwd: repo, stdio: "pipe" });
  git("init", "-q");
  writeFileSync(join(repo, "component-metadata.json"), "{}\n");
  git("add", ".");
  git("commit", "-q", "-m", "base");
  assert.deepEqual(trackedChanges(repo), []);
  writeFileSync(join(repo, "component-metadata.json"), '{ "kbd": {} }\n');
  git("add", "component-metadata.json");
  assert.deepEqual(trackedChanges(repo), ["component-metadata.json"]);
  writeFileSync(join(repo, "untracked.txt"), "x");
  git("commit", "-q", "-m", "regenerate");
  assert.deepEqual(trackedChanges(repo), []);
});

test("an install that was not made from this lockfile, or a borrowed one, is refused", (t) => {
  const root = tempDir(t);
  writeFileSync(join(root, "pnpm-lock.yaml"), "lockfileVersion: '9.0'\nnew\n");
  assert.match(installProblem(root), /not installed/);
  mkdirSync(join(root, "node_modules/.bin"), { recursive: true });
  mkdirSync(join(root, "node_modules/.pnpm"));
  writeFileSync(join(root, "node_modules/.pnpm/lock.yaml"), "lockfileVersion: '9.0'\nold\n");
  assert.match(installProblem(root), /not installed from this pnpm-lock\.yaml/);
  writeFileSync(join(root, "node_modules/.pnpm/lock.yaml"), "lockfileVersion: '9.0'\nnew\n");
  assert.equal(installProblem(root), undefined);

  const borrower = tempDir(t);
  writeFileSync(join(borrower, "pnpm-lock.yaml"), "lockfileVersion: '9.0'\nnew\n");
  symlinkSync(join(root, "node_modules"), join(borrower, "node_modules"));
  assert.match(installProblem(borrower), /symlink/);
});

test("the real root test list knows what release-guard imports", () => {
  const guard = findRootScriptTests().find((test) => test.path === "scripts/release-guard.test.mjs");
  assert.ok(guard.imports.includes("scripts/release-guard.mjs"));
  assert.equal(guard.readsUiSrc, false);
});

test("a shipped shell mdx change runs the guard tests without linting the mdx", () => {
  const checks = ids(["packages/ui/src/components/organisms/site-footer/site-footer.mdx"]);
  assert.ok(checks.includes("test:packages/ui"));
  assert.ok(!checks.some((id) => id.startsWith("eslint:")));
});

test("deleted files are not linted", () => {
  assert.ok(!ids(["apps/registry/lib/deleted.ts"]).some((id) => id.startsWith("eslint:")));
});

test("registry messages run i18n, design changes run the token tests", () => {
  assert.ok(ids(["apps/registry/messages/fr.json"]).includes("i18n"));
  assert.deepEqual(ids(["packages/design/tokens.json"]), ["test:packages/design"]);
});

test("component pages run the component-mdx gate, site messages do not", () => {
  assert.ok(ids(["apps/registry/content/components/badge/fr.mdx"]).includes("component-mdx"));
  assert.ok(ids(["apps/registry/content/components/badge/fr.mdx"]).includes("i18n"));
  assert.ok(ids(["apps/registry/lib/component-locales.ts"]).includes("component-mdx"));
  assert.ok(ids(["apps/registry/registry.json"]).includes("component-mdx"));
  assert.ok(!ids(["apps/registry/messages/fr.json"]).includes("component-mdx"));
  const step = planChecks(["apps/registry/content/components/badge/en.mdx"], fake).find((check) => check.id === "component-mdx").steps[0];
  assert.deepEqual(step, { cwd: "apps/registry", run: "verify-mdx" });
});

test("the real guard list includes the guards CI failed on", () => {
  const guards = findScanTests("packages/ui/src");
  for (const name of ["affordance-guards.test.tsx", "shell-brand-guard.test.ts", "client-directives.test.ts", "black-surface-borders.test.ts", "glass-budget.test.ts"]) {
    assert.ok(guards.some((path) => path.endsWith(`/${name}`)), `${name} is missing from the guard list`);
  }
});
