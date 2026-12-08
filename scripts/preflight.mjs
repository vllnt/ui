#!/usr/bin/env node
/**
 * pnpm preflight: run CI's cheap checks for the files this branch changes,
 * before a push, and print the fix command for each failure.
 *
 * Usage:
 *   pnpm preflight                 # changed files vs the merge-base with origin/main
 *   pnpm preflight --base <ref>    # another base (or PREFLIGHT_BASE=<ref>)
 *   pnpm preflight --dry-run       # print the plan, run nothing
 *   pnpm preflight --verbose       # print every check's output, not only failures
 *   node scripts/preflight.mjs --hook   # what .githooks/pre-push runs: also fails
 *                                       # when a tracked file differs from HEAD
 *
 * The changed files are the working tree (committed, staged, unstaged and
 * untracked) against the merge-base. Only the checks those files can break run:
 * registry drift and integrity, atomic levels, "use client", component
 * definitions, eslint on the changed files, typecheck of the changed packages,
 * the source-scanning guard tests, the tests related to the changed files, the
 * root script tests, i18n, component pages and tokens. It never runs a build, Storybook,
 * Playwright or a full test suite: CI stays the judge for those.
 *
 * Registry drift regenerates the tracked registry files in place, as CI's
 * registry build does, so a failure leaves the fix in the working tree.
 *
 * A push sends HEAD, not the working tree, so with --hook a tracked file that
 * differs from HEAD (staged or not) fails before any check runs. Without it,
 * preflight warns. It also stops early when node_modules does not match
 * pnpm-lock.yaml (a stale or borrowed install gives unrelated errors).
 *
 * Tools run from node_modules/.bin, never through `pnpm run`, which may start
 * an install. The pre-push hook (.githooks/pre-push) calls this script; skip it
 * once with SKIP_PREFLIGHT=1.
 */

import { spawn, spawnSync } from "node:child_process";
import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs";
import { delimiter, dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

const CODE = /\.(?:[cm]?[jt]sx?)$/;
const REGISTRY_TRACKED = [
  "apps/registry/registry.json",
  "apps/registry/lib/component-metadata.json",
  "apps/registry/lib/component-slugs.json",
  "apps/registry/lib/component-demos.json",
];
/** Workspace packages, nearest first when one path is inside another. */
const PACKAGES = [
  "apps/native-catalog",
  "apps/registry",
  "packages/design",
  "packages/ui",
  "packages/ui-core",
  "packages/ui-native",
];
/** Root script tests that read these files too (package manifest, ignore list, workflows). */
const ROOT_TEST_EXTRA_INPUTS = {
  "scripts/agent-docs.test.mjs": /^(?:packages\/ui\/package\.json|\.gitignore|\.github\/workflows\/)/,
  "scripts/release-guard.test.mjs": /^(?:packages\/ui\/package\.json|\.gitignore|\.github\/workflows\/)/,
};
/** Tests that read build output (apps/registry/public/r): CI runs them after the build. */
const NEEDS_BUILD = ["apps/registry/lib/site-content.test.ts"];
/** Test files that scan many source files: `vitest related` cannot see them. */
const SCAN = /\b(?:readdirSync|globSync|readdir)\(/;

const shellQuote = (value) => (/^[\w./@:=+-]+$/.test(value) ? value : `'${value.replaceAll("'", "'\\''")}'`);

function packageOf(file) {
  return PACKAGES.find((dir) => file.startsWith(`${dir}/`));
}

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

/** Test files under `dir` (repo-relative) whose source scans directories. */
export function findScanTests(dir, root = ROOT) {
  const found = [];
  const walk = (current) => {
    for (const entry of readdirSync(join(root, current), { withFileTypes: true })) {
      if (entry.name === "node_modules") continue;
      const path = `${current}/${entry.name}`;
      if (entry.isDirectory()) walk(path);
      else if (/\.test\.tsx?$/.test(entry.name) && SCAN.test(readFileSync(join(root, path), "utf8"))) {
        found.push(path);
      }
    }
  };
  if (existsSync(join(root, dir))) walk(dir);
  return found.sort();
}

/** scripts/*.test.mjs with the repo paths they import and whether they read packages/ui/src. */
export function findRootScriptTests(root = ROOT) {
  return readdirSync(join(root, "scripts"))
    .filter((name) => name.endsWith(".test.mjs"))
    .sort()
    .map((name) => {
      const source = readFileSync(join(root, "scripts", name), "utf8");
      const imports = [...source.matchAll(/^import[^"']*["'](\.{1,2}\/[^"']+)["']/gm)].map(([, specifier]) =>
        relative(root, join(root, "scripts", specifier)),
      );
      return { imports, path: `scripts/${name}`, readsUiSrc: source.includes("packages/ui/src") };
    });
}

/**
 * The checks for a list of changed repo-relative paths. `exists(path)` tells
 * deleted files apart; `scanTests(dir)` lists a directory's guard tests;
 * `rootScriptTests()` lists the root script tests.
 * Each check is { id, title, steps: [{ cwd, run }], fix, fixFor?, needs? }:
 * `run` is a shell command whose binaries resolve from the package's
 * node_modules/.bin; `fixFor(output)` may narrow the fix to the failing files;
 * `needs` names a check that must finish first.
 */
export function planChecks(
  changed,
  {
    exists = (path) => existsSync(join(ROOT, path)),
    rootScriptTests = findRootScriptTests,
    scanTests = findScanTests,
    scripts = (dir) => readJson(join(ROOT, dir, "package.json")).scripts ?? {},
  } = {},
) {
  const present = changed.filter(exists);
  const has = (test) => changed.some(test);
  const under = (prefix) => (file) => file.startsWith(prefix);
  const checks = [];

  const uiSrc = has(under("packages/ui/src/"));
  const registryInput =
    uiSrc ||
    has((file) => /^apps\/registry\/(?:registry\.json|lib\/|scripts\/)/.test(file)) ||
    has((file) => file === "packages/ui-native/registry.json");

  if (registryInput) {
    checks.push({
      fix:
        "The regenerated files are now in your working tree. Commit them (a push sends HEAD, not the working tree):\n" +
        `  git add ${REGISTRY_TRACKED.join(" ")} && git commit -m "chore(registry): regenerate metadata"`,
      id: "registry-drift",
      steps: [
        { cwd: "apps/registry", run: "tsx scripts/inline-component-source.ts" },
        { cwd: "apps/registry", run: "tsx scripts/generate-component-metadata.ts" },
        { cwd: "apps/registry", run: "tsx scripts/check-registry-drift.ts" },
      ],
      title: "registry metadata is regenerated and committed",
    });
    checks.push({
      fix:
        "Export each name it lists from packages/ui/src/index.ts (a lib helper used by a component\n" +
        "  must be a public export: the shims import it from @vllnt/ui), or fix the registry item it names. Then:\n" +
        "  pnpm -F @vllnt/ui-registry registry:sync-shims && pnpm -F @vllnt/ui-registry registry:integrity",
      id: "registry-integrity",
      needs: "registry-drift",
      steps: [{ cwd: "apps/registry", run: "tsx scripts/check-registry-integrity.ts" }],
      title: "registry integrity (shims import only public exports)",
    });
  }

  if (has(under("packages/ui/src/components/"))) {
    checks.push({
      fix: "Move the import to an allowed level (docs/agents/COMPONENTS.md#atomic-design-levels), then: pnpm -F @vllnt/ui check:atomic",
      id: "atomic-ui",
      steps: [{ cwd: "packages/ui", run: scripts("packages/ui")["check:atomic"] }],
      title: "atomic design levels (@vllnt/ui)",
    });
    checks.push({
      fix: "Add the missing story, fix the docs import or props it names, then: pnpm -F @vllnt/ui exec tsx scripts/verify-stories.ts",
      id: "verify-stories",
      steps: [{ cwd: "packages/ui", run: "tsx scripts/verify-stories.ts" }],
      title: "story coverage, docs imports and props (verify-stories)",
    });
  }
  if (has(under("packages/ui/.storybook/"))) {
    checks.push({
      fix: "Fix the type errors above, then: pnpm -F @vllnt/ui exec tsc -p tsconfig.storybook.json",
      id: "tsc:packages/ui/.storybook",
      steps: [{ cwd: "packages/ui", run: "tsc -p tsconfig.storybook.json" }],
      title: "typecheck the Storybook config (tsconfig.storybook.json)",
    });
  }
  if (has(under("packages/ui-native/src/"))) {
    checks.push({
      fix: "Move the import to an allowed level (docs/agents/COMPONENTS.md#atomic-design-levels), then: pnpm -F @vllnt/ui-native check:atomic",
      id: "atomic-native",
      steps: [{ cwd: "packages/ui-native", run: scripts("packages/ui-native")["check:atomic"] }],
      title: "atomic design levels (@vllnt/ui-native)",
    });
  }
  if (uiSrc) {
    checks.push({
      fix: 'Add or remove the "use client" directive the message names, then: pnpm -F @vllnt/ui check:use-client',
      id: "use-client",
      steps: [{ cwd: "packages/ui", run: scripts("packages/ui")["check:use-client"] }],
      title: '"use client" directives',
    });
    checks.push({
      fix: "Edit the <id>.definition.ts, not its generated files, then: pnpm -F @vllnt/ui definitions:generate",
      id: "definitions",
      steps: [{ cwd: "packages/ui", run: scripts("packages/ui")["definitions:check"] }],
      title: "component definitions match their generated files",
    });
  }

  // eslint on the changed code files, per package.
  const lintable = new Map();
  for (const file of present) {
    const dir = packageOf(file);
    if (!dir || !CODE.test(file) || !exists(`${dir}/eslint.config.js`)) continue;
    lintable.set(dir, [...(lintable.get(dir) ?? []), relative(dir, file)]);
  }
  for (const [dir, files] of lintable) {
    const name = readJson(join(ROOT, dir, "package.json")).name;
    const list = files.map(shellQuote).join(" ");
    checks.push({
      fix: `pnpm -F ${name} exec eslint --fix ${list}   (then fix what it cannot)`,
      id: `eslint:${dir}`,
      steps: [{ cwd: dir, run: `eslint --cache --cache-location node_modules/.cache/eslint/ --no-warn-ignored ${list}` }],
      title: `eslint, ${files.length} changed file${files.length === 1 ? "" : "s"} in ${dir}`,
    });
  }

  // Typecheck of each changed package that CI typechecks without a build.
  if (has((file) => file.startsWith("packages/ui/") && (CODE.test(file) || file.endsWith(".json")))) {
    checks.push({
      fix: "Fix the type errors above, then: pnpm -F @vllnt/ui exec tsc --noEmit --project tsconfig.build.json",
      id: "tsc:packages/ui",
      // The build info cache makes a rerun check only what changed.
      steps: [{ cwd: "packages/ui", run: "tsc --noEmit --project tsconfig.build.json --incremental --tsBuildInfoFile node_modules/.cache/tsc/preflight.tsbuildinfo" }],
      title: "typecheck @vllnt/ui (tsconfig.build.json)",
    });
  }
  for (const dir of ["packages/ui-core", "packages/ui-native", "apps/native-catalog"]) {
    const run = scripts(dir).typecheck;
    if (run && has((file) => file.startsWith(`${dir}/`) && (CODE.test(file) || file.endsWith(".json")))) {
      const name = readJson(join(ROOT, dir, "package.json")).name;
      checks.push({
        fix: `Fix the type errors above, then: pnpm -F ${name} typecheck`,
        id: `tsc:${dir}`,
        steps: [{ cwd: dir, run }],
        title: `typecheck ${name}`,
      });
    }
  }

  // Tests: the ones related to the changed files, plus the guard tests.
  for (const dir of PACKAGES) {
    if (!has(under(`${dir}/`)) && !(uiSrc && dir === "apps/registry")) continue;
    const run = scripts(dir)["test:once"] ?? "";
    const mine = present.filter((file) => file.startsWith(`${dir}/`) && CODE.test(file));
    const guards = dir === "packages/ui" && uiSrc
      ? scanTests("packages/ui/src")
      : dir === "apps/registry"
        ? scanTests("apps/registry/lib").concat(scanTests("apps/registry/app"))
        : [];
    const name = readJson(join(ROOT, dir, "package.json")).name;
    if (dir === "packages/design") {
      checks.push({
        fix: "pnpm tokens:generate, commit the generated files, then: pnpm -F @vllnt/design-source test:once",
        id: "test:packages/design",
        steps: [{ cwd: dir, run }],
        title: "token source tests and generated tokens",
      });
      continue;
    }
    if (mine.length === 0 && guards.length === 0) continue;
    const files = [...new Set([...mine, ...guards])].map((file) => shellQuote(relative(dir, file))).join(" ");
    if (run.startsWith("vitest")) {
      const exclude = NEEDS_BUILD.filter((file) => file.startsWith(`${dir}/`)).map((file) => ` --exclude ${shellQuote(relative(dir, file))}`).join("");
      checks.push({
        fix: `Fix the failing tests above, then: pnpm -F ${name} exec vitest related --run ${files}`,
        fixFor: (output) => {
          const failing = [...new Set([...output.matchAll(/^\s*FAIL\s+(\S+\.test\.[cm]?[jt]sx?)/gm)].map(([, file]) => file))];
          return failing.length > 0 ? `Fix the failing tests above, then: pnpm -F ${name} exec vitest run ${failing.join(" ")}` : undefined;
        },
        id: `test:${dir}`,
        steps: [{ cwd: dir, run: `vitest related --run --passWithNoTests${exclude} ${files}` }],
        title: `tests related to the changes${guards.length > 0 ? ` + ${guards.length} guard tests` : ""} (${name})`,
      });
    } else if (run.startsWith("jest")) {
      checks.push({
        fix: `Fix the failing tests above, then: pnpm -F ${name} exec jest --findRelatedTests ${files}`,
        id: `test:${dir}`,
        steps: [{ cwd: dir, run: `jest --runInBand --passWithNoTests --findRelatedTests ${files}` }],
        title: `tests related to the changes (${name})`,
      });
    }
  }

  // Root script tests (CI "Repo Checks"): a test runs when it or a file it
  // imports changed, or when it reads packages/ui/src and that changed.
  const rootTests = rootScriptTests()
    .filter(
      ({ path, imports, readsUiSrc }) =>
        has((file) => file === path || imports.includes(file) || ROOT_TEST_EXTRA_INPUTS[path]?.test(file)) || (uiSrc && readsUiSrc),
    )
    .map(({ path }) => path);
  if (rootTests.length > 0) {
    const list = rootTests.map(shellQuote).join(" ");
    checks.push({
      fix: `Fix the failing test above, then: node --test ${list}`,
      fixFor: (output) => {
        const failing = [...new Set([...output.matchAll(/^\s*test at (scripts\/[\w.-]+\.test\.mjs)/gm)].map(([, file]) => file))];
        return failing.length > 0 ? `Fix the failing test above, then: node --test ${failing.join(" ")}` : undefined;
      },
      id: "repo-checks",
      steps: [{ cwd: ".", run: `node --test ${list}` }],
      title: `root script tests (Repo Checks), ${rootTests.length} file${rootTests.length === 1 ? "" : "s"}`,
    });
  }

  if (has((file) => /^apps\/registry\/(?:messages|content|i18n)\//.test(file))) {
    checks.push({
      fix: "Add the missing key or page in every locale (AGENTS.md, Internationalization), then: pnpm -F @vllnt/ui-registry i18n:check",
      id: "i18n",
      steps: [{ cwd: "apps/registry", run: scripts("apps/registry")["i18n:check"] }],
      title: "i18n parity (registry)",
    });
  }

  // A library gate, kept apart from the site's i18n check: every component has a
  // page in every locale with the required blocks.
  if (has((file) => /^apps\/registry\/(?:content\/components\/|registry\.json$|lib\/component-locales\.ts$|scripts\/verify-component-mdx\.ts$)/.test(file))) {
    checks.push({
      fix: "Add the missing page, frontmatter or block in every locale, then: pnpm -F @vllnt/ui-registry components:verify-mdx",
      id: "component-mdx",
      steps: [{ cwd: "apps/registry", run: scripts("apps/registry")["components:verify-mdx"] }],
      title: "component pages (registry)",
    });
  }

  return checks;
}

function git(args) {
  const result = spawnSync("git", args, { cwd: ROOT, encoding: "utf8" });
  if (result.status !== 0) throw new Error(`git ${args.join(" ")} failed: ${result.stderr.trim()}`);
  return result.stdout;
}

/** Tracked files that differ from HEAD, staged or not: a push would not send them. */
export function trackedChanges(root = ROOT) {
  const result = spawnSync("git", ["status", "--porcelain", "--untracked-files=no"], { cwd: root, encoding: "utf8" });
  if (result.status !== 0) throw new Error(`git status failed: ${result.stderr.trim()}`);
  return result.stdout.split("\n").filter(Boolean).map((line) => line.slice(3));
}

/** Why the install cannot be trusted (missing, or not built from this lockfile), or undefined. */
export function installProblem(root = ROOT) {
  const modules = join(root, "node_modules");
  if (!existsSync(join(modules, ".bin"))) return "dependencies are not installed";
  if (lstatSync(modules).isSymbolicLink()) return "node_modules is a symlink to another checkout's install";
  const installed = join(modules, ".pnpm/lock.yaml");
  if (!existsSync(installed) || readFileSync(installed, "utf8") !== readFileSync(join(root, "pnpm-lock.yaml"), "utf8")) {
    return "node_modules was not installed from this pnpm-lock.yaml (stale or borrowed install)";
  }
  return undefined;
}

/** A fix line for a base ref that git cannot use. */
function baseProblem(base) {
  if (!base || base.startsWith("-")) return { message: "--base needs a ref", fix: "pnpm preflight --base origin/main" };
  if (spawnSync("git", ["rev-parse", "--verify", "--quiet", `${base}^{commit}`], { cwd: ROOT }).status !== 0) {
    return { message: `base ${base} does not exist here`, fix: base === "origin/main" ? "git fetch origin main" : `git fetch origin, or pass an existing ref with --base` };
  }
  if (spawnSync("git", ["merge-base", "HEAD", base], { cwd: ROOT }).status !== 0) {
    const shallow = git(["rev-parse", "--is-shallow-repository"]).trim() === "true";
    return { message: `HEAD and ${base} share no commit`, fix: shallow ? "git fetch --unshallow" : `git fetch origin, then rerun` };
  }
  return undefined;
}

function changedFiles(base) {
  const mergeBase = git(["merge-base", "HEAD", base]).trim();
  const tracked = git(["diff", "--name-only", "--no-renames", mergeBase]).split("\n");
  const untracked = git(["ls-files", "--others", "--exclude-standard"]).split("\n");
  return { files: [...new Set([...tracked, ...untracked])].filter(Boolean).sort(), mergeBase };
}

/**
 * The environment for a check: without git's GIT_* variables. A hook runs with
 * GIT_DIR set, and a test that runs git in a temp directory would then act on
 * this repository (a `git init` there marked the shared config bare).
 */
export function checkEnv(env = process.env) {
  return Object.fromEntries(Object.entries(env).filter(([key]) => !key.startsWith("GIT_")));
}

function runStep({ cwd, run }) {
  const dir = join(ROOT, cwd);
  const PATH = [join(dir, "node_modules/.bin"), join(ROOT, "node_modules/.bin"), process.env.PATH].join(delimiter);
  return new Promise((resolve) => {
    const child = spawn("sh", ["-c", run], { cwd: dir, env: { ...checkEnv(), FORCE_COLOR: "0", NO_COLOR: "1", PATH } });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.on("error", (error) => resolve({ ok: false, output: `${output}\n${error.message}` }));
    child.on("close", (code) => resolve({ ok: code === 0, output }));
  });
}

async function runCheck(check) {
  const t0 = Date.now();
  let output = "";
  for (const step of check.steps) {
    const result = await runStep(step);
    output += `$ (${step.cwd}) ${step.run}\n${result.output}`;
    if (!result.ok) return { ok: false, output, seconds: (Date.now() - t0) / 1000 };
  }
  return { ok: true, output, seconds: (Date.now() - t0) / 1000 };
}

function tail(text, lines) {
  const all = text.trimEnd().split("\n");
  return (all.length > lines ? [`… (${all.length - lines} earlier lines cut; rerun with --verbose)`, ...all.slice(-lines)] : all).join("\n");
}

const indent = (text, prefix) => text.replace(/^/gm, prefix);

/**
 * Runs the checks, at most `jobs` at a time, the slow ones first. A check
 * with `needs` starts after that check finished, whatever its result.
 */
async function runAll(checks, { jobs, verbose }) {
  const SLOW = /^(?:tsc|test):/;
  const queue = [...checks.filter((check) => SLOW.test(check.id)), ...checks.filter((check) => !SLOW.test(check.id))];
  const results = new Map();
  const done = new Map();
  const report = (check, result) => {
    console.log(`${result.ok ? "pass" : "FAIL"}  ${check.title}  (${result.seconds.toFixed(1)} s)`);
    if (verbose || !result.ok) console.log(indent(tail(result.output, verbose ? Infinity : 60), "      "));
    if (!result.ok) {
      check.fix = check.fixFor?.(result.output) ?? check.fix;
      console.log(indent(`fix: ${check.fix}`, "      "));
    }
  };
  const worker = async () => {
    while (queue.length > 0) {
      const check = queue.shift();
      // `needs` comes earlier in the queue, so it has started by now.
      if (check.needs) await done.get(check.needs);
      const promise = runCheck(check);
      done.set(check.id, promise);
      const result = await promise;
      results.set(check, result);
      report(check, result);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, jobs) }, worker));
  return checks.filter((check) => !results.get(check)?.ok);
}

async function main(argv) {
  const baseIndex = argv.indexOf("--base");
  const base = baseIndex >= 0 ? argv[baseIndex + 1] : (process.env.PREFLIGHT_BASE ?? "origin/main");
  const dryRun = argv.includes("--dry-run");
  const verbose = argv.includes("--verbose");
  const hook = argv.includes("--hook");
  const jobs = Math.max(1, Number.parseInt(process.env.PREFLIGHT_JOBS ?? "", 10) || 3);
  const started = Date.now();
  const stop = (message, fix) => {
    console.error(`preflight: ${message}\n  fix: ${fix}\n  skip once: SKIP_PREFLIGHT=1 git push`);
    return 1;
  };

  const dirty = trackedChanges();
  if (dirty.length > 0) {
    const list = dirty.slice(0, 10).map((file) => `\n    ${file}`).join("") + (dirty.length > 10 ? `\n    … ${dirty.length - 10} more` : "");
    if (hook) return stop(`${dirty.length} tracked file(s) differ from HEAD, and a push sends HEAD only:${list}`, "commit or stash first, then push again");
    console.log(`preflight: note: ${dirty.length} tracked file(s) differ from HEAD; the checks see them, a push does not.`);
  }

  const install = installProblem();
  if (install) return stop(install, "pnpm install --frozen-lockfile");

  const badBase = baseProblem(base);
  if (badBase) return stop(badBase.message, badBase.fix);

  const { files, mergeBase } = changedFiles(base);
  console.log(`preflight: ${files.length} changed file${files.length === 1 ? "" : "s"} vs ${base} (merge-base ${mergeBase.slice(0, 8)})`);
  const checks = planChecks(files);
  if (checks.length === 0) {
    console.log("preflight: nothing to check.");
    return 0;
  }
  if (dryRun) {
    for (const check of checks) {
      console.log(`- ${check.title}`);
      for (const step of check.steps) console.log(`    (${step.cwd}) ${step.run}`);
    }
    return 0;
  }

  const failed = await runAll(checks, { jobs, verbose });
  const total = ((Date.now() - started) / 1000).toFixed(1);
  if (failed.length > 0) {
    console.log(`\npreflight: ${failed.length} of ${checks.length} checks failed in ${total} s:`);
    for (const check of failed) console.log(`  - ${check.title}\n${indent(`fix: ${check.fix}`, "    ")}`);
    console.log("CI runs the same checks and would fail. Skip once (emergencies only): SKIP_PREFLIGHT=1 git push");
    return 1;
  }
  console.log(`\npreflight: all ${checks.length} checks passed in ${total} s.`);
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}
