import assert from "node:assert/strict";
import { test } from "node:test";

import { findRootScriptTests, findScanTests, planChecks } from "./preflight.mjs";

const fake = {
  exists: (path) => !path.includes("deleted"),
  rootScriptTests: () => [
    { imports: ["scripts/release-guard.mjs"], path: "scripts/release-guard.test.mjs", readsUiSrc: false },
    { imports: [], path: "scripts/docs-wording.test.mjs", readsUiSrc: true },
  ],
  scanTests: (dir) => (dir === "packages/ui/src" ? ["packages/ui/src/components/shell-brand-guard.test.ts"] : []),
  scripts: () => ({ "check:atomic": "atomic", "check:use-client": "use-client", "definitions:check": "defs", "i18n:check": "i18n", "test:once": "vitest run", typecheck: "tsc" }),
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

test("the real guard list includes the guards CI failed on", () => {
  const guards = findScanTests("packages/ui/src");
  for (const name of ["affordance-guards.test.tsx", "shell-brand-guard.test.ts", "client-directives.test.ts", "black-surface-borders.test.ts", "glass-budget.test.ts"]) {
    assert.ok(guards.some((path) => path.endsWith(`/${name}`)), `${name} is missing from the guard list`);
  }
});
