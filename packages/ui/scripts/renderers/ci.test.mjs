import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";

const workflow = readFileSync(join(import.meta.dirname, "../../../../.github/workflows/ci.yml"), "utf8");

/** The shell script of the step with this name, taken from ci.yml so the workflow itself is under test. */
function stepScript(name) {
  const lines = workflow.split("\n");
  const start = lines.findIndex((line) => line.trim().replace(/^- /, "") === `name: ${name}`);
  assert.notEqual(start, -1, `ci.yml has no step named "${name}"`);
  const run = lines.findIndex((line, index) => index > start && /^\s+run: \|$/.test(line));
  assert.notEqual(run, -1, `step "${name}" has no multi-line run`);
  const indent = lines[run + 1].search(/\S/);
  const body = [];
  for (const line of lines.slice(run + 1)) {
    if (line.trim() !== "" && line.search(/\S/) < indent) break;
    body.push(line.slice(indent));
  }
  return body.join("\n");
}

/** The text of one top-level job in ci.yml, from its key to the next job. */
function jobBlock(id) {
  const lines = workflow.split("\n");
  const start = lines.findIndex((line) => line.trimEnd() === `  ${id}:`);
  assert.notEqual(start, -1, `ci.yml has no job "${id}"`);
  const end = lines.findIndex((line, index) => index > start && /^ {2}\S/.test(line) && !line.trimStart().startsWith("#"));
  return lines.slice(start, end === -1 ? undefined : end).join("\n");
}

/** Run the "Detect affected areas" script on a throwaway repo whose head commit adds these files. */
function detect(files, event = "pull_request") {
  const repo = mkdtempSync(join(tmpdir(), "ci-filter-"));
  try {
    const git = (...args) =>
      execFileSync("git", ["-c", "user.name=ci", "-c", "user.email=ci", "-c", "commit.gpgsign=false",
        "-c", "core.hooksPath=/dev/null", ...args], { cwd: repo, encoding: "utf8" }).trim();
    git("init", "--quiet");
    writeFileSync(join(repo, "base.txt"), "base\n");
    git("add", "-A");
    git("commit", "--quiet", "-m", "base");
    const base = git("rev-parse", "HEAD");
    for (const file of files) {
      mkdirSync(dirname(join(repo, file)), { recursive: true });
      writeFileSync(join(repo, file), "changed\n");
    }
    writeFileSync(join(repo, "head.txt"), "head\n");
    git("add", "-A");
    git("commit", "--quiet", "-m", "head");
    const output = `${repo}.output`;
    const result = spawnSync("bash", ["-c", stepScript("Map changed files to affected job groups")], {
      cwd: repo,
      encoding: "utf8",
      env: { ...process.env, EVENT: event, BASE: event === "pull_request" ? base : "", GITHUB_OUTPUT: output },
    });
    assert.equal(result.status, 0, result.stderr);
    const lines = readFileSync(output, "utf8").trim().split("\n");
    rmSync(output, { force: true });
    return Object.fromEntries(lines.filter((line) => line.includes("=")).map((line) => line.split("=")));
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
}

/** Run the aggregation script of the `required` job. Returns its exit status. */
function required({ results, affected, renderers, threedAffected = "false", threed = "skipped", cleanInstallAffected = "false", cleanInstall = "skipped" }) {
  return spawnSync("bash", ["-c", stepScript("Every affected lane passed")], {
    encoding: "utf8",
    env: {
      PATH: process.env.PATH,
      RESULTS: JSON.stringify(results),
      RENDERERS_AFFECTED: affected,
      RENDERERS_RESULT: renderers,
      THREED_AFFECTED: threedAffected,
      THREED_RESULT: threed,
      CLEAN_INSTALL_AFFECTED: cleanInstallAffected,
      CLEAN_INSTALL_RESULT: cleanInstall,
    },
  }).status;
}

/** The outputs for a change that touches `packages/ui/` (web, 3D and the clean install all read it) or one renderer package. */
const only = (renderers, web = "true") => ({ core: "false", native: "false", web, renderers, threed: web, cleaninstall: web });
const every = { core: "true", native: "true", web: "true", renderers: "true", threed: "true", cleaninstall: "true" };

test("a renderer-only change runs the renderer gates and the web lane, not core or native", () => {
  assert.deepEqual(detect(["packages/ui/scripts/renderers/targets/wc/element.ts"]), only("true"));
});

test("the generated packages and the renderer fixtures run the renderer gates", () => {
  assert.deepEqual(detect(["packages/ui-wc/src/generated/badge.ts"]), only("true", "false"));
  assert.deepEqual(detect(["packages/ui/test/fixtures/renderers/wc/adapter.ts"]), only("true"));
});

test("any change under packages/ui runs them, because parity builds the whole package", () => {
  const files = [
    "packages/ui/src/components/atoms/badge/badge.recipe.ts",
    "packages/ui/src/components/atoms/card/card.tsx",
    "packages/ui/src/lib/component-definition.ts",
    "packages/ui/src/lib/format-date.ts",
    "packages/ui/src/lib/named.ts",
    "packages/ui/src/lib/ui-sdk.tsx",
    "packages/ui/src/lib/web-platform.ts",
    "packages/ui/tsup.config.ts",
    "packages/ui/postcss.config.mjs",
    "packages/ui/tsconfig.build.json",
    "packages/ui/scripts/write-subpaths.ts",
    "packages/ui/scripts/minify-dist.mjs",
    "packages/ui/scripts/generate-definitions.ts",
  ];
  assert.deepEqual(files.filter((file) => detect([file]).renderers !== "true"), []);
});

test("the dependency check and the fonts the gate reads run them", () => {
  const files = ["scripts/renderer-dependencies.ts", "apps/registry/assets/fonts/jetbrains-mono/JetBrainsMono-Medium.woff2"];
  assert.deepEqual(files.filter((file) => detect([file]).renderers !== "true"), []);
});

test("a shared input runs every lane, the renderers included", () => {
  for (const file of ["pnpm-lock.yaml", ".github/workflows/ci.yml", "packages/ui-core/src/index.ts", "packages/design/tokens.json"]) {
    assert.deepEqual(detect([file]), every, file);
  }
});

test("an unrelated change runs no renderer gate", () => {
  assert.deepEqual(detect(["docs/agents/PR_PLAYBOOK.md"]), { core: "false", native: "false", web: "false", renderers: "false", threed: "false", cleaninstall: "false" });
  assert.deepEqual(detect(["packages/ui-native/src/index.ts"]), { core: "false", native: "true", web: "false", renderers: "false", threed: "false", cleaninstall: "true" });
});

test("a ui-3d change runs the 3D gates and no other lane", () => {
  assert.deepEqual(detect(["packages/ui-3d/src/index.ts"]), { core: "false", native: "false", web: "false", renderers: "false", threed: "true", cleaninstall: "false" });
});

test("the web package and the shared inputs run the 3D gates, and the other packages do not", () => {
  assert.equal(detect(["packages/ui/src/lib/format-date.ts"]).threed, "true");
  assert.equal(detect(["packages/ui-core/src/index.ts"]).threed, "true");
  assert.equal(detect(["packages/ui-wc/src/generated/badge.ts", "packages/ui-native/src/index.ts"]).threed, "false");
});

test("one renderer file among unrelated ones is enough", () => {
  assert.equal(detect(["README.md", "docs/a.md", "packages/ui/scripts/renderers/model.ts"]).renderers, "true");
});

test("every push to main runs every lane", () => {
  assert.deepEqual(detect([], "push"), every);
});

test("the renderer job runs on the filter output and the required gate waits for it", () => {
  const job = jobBlock("renderers");
  assert.match(job, /^\s+needs:\s*changes\s*$/m);
  assert.match(job, /^\s+if:\s*needs\.changes\.outputs\.renderers\s*==\s*['"]true['"]\s*$/m);
  assert.match(jobBlock("required"), /^\s+needs:\s*\[[^\]]*\brenderers\b[^\]]*\]/m);
});

test("the Vue renderer sources and fixtures run the renderer gates", () => {
  assert.deepEqual(detect(["packages/ui-vue/src/generated/badge.ts"]), only("true", "false"));
  assert.deepEqual(detect(["packages/ui-vue/src/slot.ts"]), only("true", "false"));
  assert.deepEqual(detect(["packages/ui-vue/package.json"]), only("true", "false"));
  assert.deepEqual(detect(["packages/ui/test/fixtures/renderers/vue/adapter.ts"]), only("true"));
});

test("the Svelte renderer sources and fixtures run the renderer gates", () => {
  assert.deepEqual(detect(["packages/ui-svelte/src/generated/Badge.svelte"]), only("true", "false"));
  assert.deepEqual(detect(["packages/ui-svelte/src/merge-props.ts"]), only("true", "false"));
  assert.deepEqual(detect(["packages/ui-svelte/package.json"]), only("true", "false"));
  assert.deepEqual(detect(["packages/ui/test/fixtures/renderers/svelte/Host.svelte"]), only("true"));
});

test("the Solid renderer sources and fixtures run the renderer gates", () => {
  assert.deepEqual(detect(["packages/ui-solid/src/generated/badge.ts"]), only("true", "false"));
  assert.deepEqual(detect(["packages/ui-solid/src/slot.ts"]), only("true", "false"));
  assert.deepEqual(detect(["packages/ui-solid/package.json"]), only("true", "false"));
  assert.deepEqual(detect(["packages/ui/test/fixtures/renderers/solid/Host.tsx"]), only("true"));
});

test("the renderer gates run once per target, and no leg stops another", () => {
  const job = jobBlock("renderers");
  const legs = [...job.matchAll(/^\s+- target:\s*(\S+)\s*\n\s+name:\s*(.+?)\s*$/gm)].map(([, target, name]) => [target, name]);
  assert.deepEqual(legs, [
    ["wc", "Renderer Gates (Web Components)"], ["vue", "Renderer Gates (Vue)"],
    ["svelte", "Renderer Gates (Svelte)"], ["solid", "Renderer Gates (Solid)"],
  ]);
  assert.match(job, /^\s+fail-fast:\s*false\s*$/m);
  assert.match(job, /^\s+max-parallel:\s*4\s*$/m);
});

test("each leg keeps its check name, verifies its own target and uploads its own evidence", () => {
  const job = jobBlock("renderers");
  assert.match(job, /^ {4}name:\s*\$\{\{\s*matrix\.name\s*\}\}\s*$/m);
  assert.match(job, /^\s+run:\s*pnpm renderers verify \$\{\{\s*matrix\.target\s*\}\}\s*$/m);
  assert.match(job, /^\s+name:\s*renderer-evidence-\$\{\{\s*matrix\.target\s*\}\}\s*$/m);
  assert.doesNotMatch(job, /pnpm renderers verify wc/);
});

for (const target of ["vue", "svelte", "solid"]) {
  test(`the ${target} leg runs its unit tests after the browsers install and before it verifies`, () => {
    const steps = jobBlock("renderers").split(/^ {6}- /m).slice(1);
    const at = (pattern) => steps.findIndex((step) => pattern.test(step));
    const install = at(/playwright install/);
    const unit = at(new RegExp(`^\\s*run:\\s*pnpm renderers test ${target}\\s*$`, "m"));
    const verify = at(/pnpm renderers verify/);
    assert.notEqual(unit, -1, `the renderer job has no step that runs \`pnpm renderers test ${target}\``);
    assert.ok(install !== -1 && install < unit && unit < verify, "the unit tests must run after the browsers install and before verify");
    assert.match(steps[unit], new RegExp(`^\\s+if:\\s*matrix\\.target\\s*==\\s*['"]${target}['"]\\s*$`, "m"));
    assert.doesNotMatch(jobBlock("renderers"), /pnpm renderers test wc/);
  });
}

test("required reads the whole renderer matrix as one result", () => {
  const block = jobBlock("required");
  assert.match(block, /^\s+RENDERERS_RESULT:\s*\$\{\{\s*needs\.renderers\.result\s*\}\}\s*$/m);
  assert.match(block, /^\s+needs:\s*\[[^\]]*\brenderers\b[^\]]*\]/m);
});

test("required passes when every lane passed or was skipped as unaffected", () => {
  const passed = ["success", "success", "skipped", "success"];
  assert.equal(required({ results: passed, affected: "true", renderers: "success" }), 0);
  assert.equal(required({ results: ["success", "skipped", "skipped"], affected: "false", renderers: "skipped" }), 0);
});

test("required fails when the renderer gates were affected but skipped", () => {
  assert.equal(required({ results: ["success", "skipped"], affected: "true", renderers: "skipped" }), 1);
  assert.equal(required({ results: ["success"], affected: "true", renderers: "" }), 1);
});

test("required fails on a failed or cancelled lane", () => {
  assert.equal(required({ results: ["success", "failure"], affected: "true", renderers: "failure" }), 1);
  assert.equal(required({ results: ["success", "cancelled"], affected: "true", renderers: "cancelled" }), 1);
  assert.equal(required({ results: ["cancelled", "skipped"], affected: "false", renderers: "skipped" }), 1);
});

test("the 3D job runs on the filter output and the required gate waits for it", () => {
  const job = jobBlock("threed");
  assert.match(job, /^\s+needs:\s*changes\s*$/m);
  assert.match(job, /^\s+if:\s*needs\.changes\.outputs\.threed\s*==\s*['"]true['"]\s*$/m);
  assert.match(jobBlock("required"), /^\s+needs:\s*\[[^\]]*\bthreed\b[^\]]*\]/m);
  assert.match(jobBlock("required"), /^\s+THREED_RESULT:\s*\$\{\{\s*needs\.threed\.result\s*\}\}\s*$/m);
});

test("the 3D job installs only ui-3d and what it needs, then runs every ui-3d gate", () => {
  const job = jobBlock("threed");
  assert.match(job, /^\s+- run:\s*pnpm install --frozen-lockfile --filter '@vllnt\/ui-3d\.\.\.'\s*$/m);
  const gates = [...job.matchAll(/^\s+run:\s*pnpm -F @vllnt\/ui-3d (\S+)\s*$/gm)].map(([, script]) => script);
  assert.deepEqual(gates, ["lint", "typecheck", "build", "test:once", "size", "pack:check"]);
});

test("the clean-install job runs on its own filter output and the required gate waits for it", () => {
  const job = jobBlock("clean-install");
  assert.match(job, /^\s+needs:\s*changes\s*$/m);
  assert.match(job, /^\s+if:\s*needs\.changes\.outputs\.cleaninstall\s*==\s*'true'\s*$/m);
  assert.match(jobBlock("required"), /^\s+needs:\s*\[[^\]]*\bclean-install\b[^\]]*\]/m);
  assert.match(jobBlock("required"), /^\s+CLEAN_INSTALL_RESULT:\s*\$\{\{\s*needs\.clean-install\.result\s*\}\}\s*$/m);
  assert.match(jobBlock("required"), /^\s+CLEAN_INSTALL_AFFECTED:\s*\$\{\{\s*needs\.changes\.outputs\.cleaninstall\s*\}\}\s*$/m);
  // The job reads nothing from the repo it needs a token for: it keeps the workflow's read-only permissions.
  assert.doesNotMatch(job, /^\s+(permissions|secrets|env):/m);
});

test("the clean install runs for what it installs and builds, and not for docs, the registry, the changelog or the catalog", () => {
  const runs = (file) => detect([file]).cleaninstall;
  const paid = [
    "packages/ui/src/components/atoms/badge/badge.tsx",
    "packages/ui-native/src/index.ts",
    "packages/ui-core/src/index.ts",
    "packages/design/tokens.json",
    "pnpm-lock.yaml",
    "pnpm-workspace.yaml",
    "package.json",
    ".github/workflows/ci.yml",
    "scripts/check-clean-install.mjs",
    "scripts/check-clean-install.test.mjs",
  ];
  const free = [
    "docs/agents/PR_PLAYBOOK.md",
    "README.md",
    "ROADMAP.md",
    "apps/registry/content/pages/docs/intents/en.mdx",
    "apps/registry/lib/docs-pages.ts",
    "apps/storybook/.storybook/main.ts",
    "apps/native-catalog/src/App.tsx",
    "CHANGELOG.md",
    "changelog.d/note.md",
    "packages/ui-3d/src/index.ts",
    "packages/ui-wc/src/generated/badge.ts",
  ];
  assert.deepEqual(paid.filter((file) => runs(file) !== "true"), []);
  assert.deepEqual(free.filter((file) => runs(file) !== "false"), []);
  assert.equal(detect([], "push").cleaninstall, "true");
});

test("the clean-install job leaves out ui-3d and the native catalog, proves the packages are absent, then builds", () => {
  const job = jobBlock("clean-install");
  const install = job.match(/^\s+- run:\s*pnpm install --frozen-lockfile (.+)$/m);
  assert.ok(install, "the job has no frozen filtered install");
  const filters = [...install[1].matchAll(/--filter '([^']+)'/g)].map(([, filter]) => filter);
  assert.deepEqual(filters, ["@vllnt/ui...", "@vllnt/ui-native...", "@vllnt/design-source..."]);

  const at = (pattern) => job.search(pattern);
  const order = [
    at(/node --test scripts\/check-clean-install\.test\.mjs/),
    at(/pnpm install --frozen-lockfile/),
    at(/node scripts\/check-clean-install\.mjs/),
    at(/pnpm -F @vllnt\/ui-core build/),
    at(/pnpm -F @vllnt\/ui build/),
    at(/pnpm -F @vllnt\/ui check:dist-imports/),
    at(/pnpm -F @vllnt\/ui-native build/),
  ];
  assert.ok(!order.includes(-1), `a step is missing: ${order}`);
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.match(job, /pnpm -F @vllnt\/ui exec tsc --noEmit --project tsconfig\.build\.json/);
  assert.match(job, /pnpm -F @vllnt\/ui-native typecheck/);
});

test("required fails when the clean install was affected but did not succeed, and passes when it was not affected", () => {
  const base = { results: ["success", "success"], affected: "false", renderers: "skipped" };
  assert.equal(required({ ...base, cleanInstallAffected: "true", cleanInstall: "success" }), 0);
  assert.equal(required({ ...base, results: ["success", "skipped"], cleanInstallAffected: "true", cleanInstall: "skipped" }), 1);
  assert.equal(required({ ...base, results: ["success", "skipped"], cleanInstallAffected: "true", cleanInstall: "" }), 1);
  assert.equal(required({ ...base, results: ["success", "failure"], cleanInstallAffected: "true", cleanInstall: "failure" }), 1);
  assert.equal(required({ ...base, results: ["success", "skipped"], cleanInstallAffected: "false", cleanInstall: "skipped" }), 0);
});

test("required fails when the 3D gates were affected but skipped, and passes when they were not affected", () => {
  assert.equal(required({ results: ["success", "success"], affected: "false", renderers: "skipped", threedAffected: "true", threed: "success" }), 0);
  assert.equal(required({ results: ["success", "skipped"], affected: "false", renderers: "skipped", threedAffected: "true", threed: "skipped" }), 1);
  assert.equal(required({ results: ["success"], affected: "false", renderers: "skipped", threedAffected: "true", threed: "" }), 1);
  assert.equal(required({ results: ["success", "skipped"], affected: "false", renderers: "skipped", threedAffected: "false", threed: "skipped" }), 0);
});
