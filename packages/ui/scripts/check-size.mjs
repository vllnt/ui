/**
 * Bundle-size check for the built `@vllnt/ui` package.
 *
 * Each check bundles one export from `dist/index.js` the way a consumer's
 * bundler would: esbuild, minified browser ESM, `process.env.NODE_ENV` set to
 * "production", with react, react-dom, next and next-themes kept external.
 * Only minified JavaScript counts (CSS does not). A check measures the code a
 * page loads up front: modules reached only through a dynamic `import()` stay
 * external. Checks marked `"withLazy": true` also count those lazy chunks.
 *
 * The gate is the change against main, not an absolute number:
 * - Each check may grow by `freeGrowthBytes` (size-budget.json) over main's
 *   size of the same check. More growth fails unless this change adds an
 *   allowance file, `size-allowances/<branch>.json`, with a reason and the
 *   bytes it accepts. Shrinking always passes and is shown as a saving.
 *   Checks marked `"gateGzip": true` also gate their gzip growth: the larger
 *   of the raw and the gzip growth must fit the same limit, and an allowance's
 *   `bytes` raises that one limit. Today these are the "Screen: ..." check
 *   and the Select, Popover, Tooltip, DropdownMenu, Tabs and Checkbox checks;
 *   size-budget.json is the source of truth.
 * - Main's size comes from the record CI's run on each main commit uploads
 *   (`size-report-<sha>`, written when SIZE_RECORD names a file; see
 *   scripts/lib/size-base.mjs). In CI, when the record for the PR's exact base
 *   commit is missing, that commit is built and measured instead.
 * - Every component and lib module stays under `perModule.maxBytes` (an
 *   absolute cap, with explicitly budgeted module overrides).
 * - Each check's `maxBytes` is a long-term ceiling, re-set at a release. It is
 *   reported (a warning when over) but does not fail a PR.
 *
 * Usage: pnpm -F @vllnt/ui size   (run `pnpm -F @vllnt/ui build` first)
 *        SIZE_RECORD=<file> pnpm -F @vllnt/ui size   (also writes this commit's record)
 *        node scripts/check-size.mjs --base <file>   (compares with a record file)
 */

import { execFileSync } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { gzipSync } from "node:zlib";

import * as esbuild from "esbuild";

import {
  baseCommit,
  branchName,
  downloadRecord,
  measureBaseBuild,
} from "./lib/size-base.mjs";
import {
  allowanceFileName,
  collectAllowances,
  compareSizes,
  deltaTable,
  formatBytes,
  markdownTable,
  measureChecks,
  overMessage,
  textTable,
} from "./lib/size-delta.mjs";

const packageDirectory = resolve(import.meta.dirname, "..");
const budget = JSON.parse(
  readFileSync(join(import.meta.dirname, "size-budget.json"), "utf8"),
);
const { freeGrowthBytes } = budget;
const { values: flags } = parseArgs({
  options: { base: { type: "string" } },
});
const inCi = process.env.GITHUB_ACTIONS === "true";

const keepDynamicImportsExternal = {
  name: "keep-dynamic-imports-external",
  setup(build) {
    build.onResolve({ filter: /.*/ }, (arguments_) =>
      arguments_.kind === "dynamic-import"
        ? { external: true, path: arguments_.path }
        : undefined,
    );
  },
};

const external = [
  "next",
  "next/*",
  "next-themes",
  "react",
  "react/*",
  "react-dom",
  "react-dom/*",
];

/** The allowance files a package directory holds, parsed. */
function readAllowanceFiles(directory) {
  const allowanceDirectory = join(directory, "size-allowances");
  if (!existsSync(allowanceDirectory)) return [];
  return readdirSync(allowanceDirectory)
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((name) => {
      const text = readFileSync(join(allowanceDirectory, name), "utf8");
      try {
        return { json: JSON.parse(text), name };
      } catch {
        return { json: null, name };
      }
    });
}

/**
 * Measures every component and lib module of `dist` in one esbuild build with
 * code splitting: a module's up-front size is its entry chunk plus every chunk
 * it imports statically, so it counts all of the module's exports (an upper
 * bound for any one of them). Modules use `perModule.maxBytes` by default.
 * Named overrides set exact caps and `perModule.skip` records exemptions.
 * This catches an eager heavy
 * dependency, a module-level side effect or an internal barrel import in any
 * component, not only in the named checks.
 */
async function measureEveryModule(options, distributionDirectory) {
  const modules = readdirSync(distributionDirectory, { recursive: true })
    .filter(
      (file) =>
        /^(components|lib)\//.test(file) &&
        file.endsWith(".js") &&
        !file.endsWith("/index.js"),
    )
    .filter((file) => !(file in budget.perModule.skip));

  const { metafile } = await esbuild.build({
    ...options,
    entryPoints: modules.map((file) => join(distributionDirectory, file)),
    metafile: true,
    plugins: [keepDynamicImportsExternal],
    splitting: true,
  });
  const outputByModule = new Map(
    Object.entries(metafile.outputs)
      .filter(([, output]) => output.entryPoint)
      .map(([path, output]) => [
        relative(distributionDirectory, resolve(output.entryPoint)),
        path,
      ]),
  );
  const upFrontBytes = (path, seen) => {
    if (seen.has(path)) return 0;
    seen.add(path);
    const output = metafile.outputs[path];
    return output.imports
      .filter(
        (imported) =>
          imported.kind === "import-statement" && !imported.external,
      )
      .reduce(
        (sum, imported) => sum + upFrontBytes(imported.path, seen),
        output.bytes,
      );
  };

  return modules
    .map((file) => ({
      bytes: upFrontBytes(outputByModule.get(file), new Set()),
      file,
    }))
    .sort((a, b) => b.bytes - a.bytes);
}

/**
 * Measures the named checks (and, with `everyModule`, every module) of the
 * built package in `directory`. Returns `{ checks, modules }`, where `checks`
 * maps each check name to `{ bytes, gzipBytes }`. With `skipMissingExports`
 * (a base commit), a check whose export the base lacks is left out.
 */
async function measure(
  directory,
  { everyModule = false, skipMissingExports = false } = {},
) {
  const distributionDirectory = join(directory, "dist");
  const distributionEntry = join(distributionDirectory, "index.js");
  const workDirectory = mkdtempSync(join(tmpdir(), "vllnt-ui-size-"));
  const entryFile = join(workDirectory, "entry.js");
  writeFileSync(entryFile, "");
  const options = {
    bundle: true,
    define: { "process.env.NODE_ENV": '"production"' },
    entryPoints: [entryFile],
    external,
    format: "esm",
    loader: { ".css": "empty" },
    logLevel: "silent",
    minify: true,
    outdir: join(workDirectory, "out"),
    platform: "browser",
    write: false,
  };
  const contexts = {
    eager: await esbuild.context({
      ...options,
      plugins: [keepDynamicImportsExternal],
    }),
    withLazy: await esbuild.context(options),
  };

  const specifier = JSON.stringify(distributionEntry);
  const measureOne = async (check) => {
    writeFileSync(
      entryFile,
      check.export === "*"
        ? `export * from ${specifier};`
        : `export { ${check.export} } from ${specifier};`,
    );
    const result =
      await contexts[check.withLazy ? "withLazy" : "eager"].rebuild();
    const scripts = result.outputFiles.filter((file) =>
      file.path.endsWith(".js"),
    );
    return {
      bytes: scripts.reduce((sum, file) => sum + file.contents.length, 0),
      gzipBytes: scripts.reduce(
        (sum, file) => sum + gzipSync(file.contents, { level: 9 }).length,
        0,
      ),
    };
  };

  let checks = {};
  let modules = [];
  try {
    if (everyModule) {
      modules = await measureEveryModule(options, distributionDirectory);
    }
    checks = await measureChecks(budget.checks, measureOne, {
      skipMissingExports,
    });
  } finally {
    await Promise.all(
      Object.values(contexts).map((context) => context.dispose()),
    );
    rmSync(workDirectory, { force: true, recursive: true });
  }
  return { checks, modules };
}

/** Main's record for the base commit, measured if CI cannot download it. */
async function findBase() {
  if (flags.base) {
    return {
      note: `Compared with the size record in ${flags.base}.`,
      record: JSON.parse(readFileSync(flags.base, "utf8")),
    };
  }
  const sha = baseCommit();
  if (!sha) {
    return { note: "No base commit to compare with (a push run on main)." };
  }
  const workDirectory = mkdtempSync(join(tmpdir(), "vllnt-ui-size-base-"));
  try {
    const record = downloadRecord(sha, workDirectory);
    return { note: `Compared with main's size record for ${sha}.`, record };
  } catch (error) {
    if (!inCi) {
      return {
        note: `Skipped the change against main: no size record for ${sha} (${error.message}). CI measures it.`,
      };
    }
    console.log(
      `No size record for ${sha} (${error.message}); building it to measure it.`,
    );
    const record = await measureBaseBuild(sha, async (directory) => ({
      allowances: readAllowanceFiles(directory).map(({ name }) => name),
      checks: (await measure(directory, { skipMissingExports: true })).checks,
      sha,
    }));
    return {
      note: `Compared with ${sha}, built in this job because main's size record was missing.`,
      record,
    };
  } finally {
    rmSync(workDirectory, { force: true, recursive: true });
  }
}

if (!existsSync(join(packageDirectory, "dist/index.js"))) {
  console.error(
    `Missing dist/index.js. Run \`pnpm -F @vllnt/ui build\` first.`,
  );
  process.exit(1);
}

const head = await measure(packageDirectory, { everyModule: true });
const allowanceFiles = readAllowanceFiles(packageDirectory);

const ceilings = budget.checks.map((check) => {
  const { bytes } = head.checks[check.name];
  return { bytes, check, over: bytes > check.maxBytes };
});
const ceilingLines = [
  "Ceilings (size-budget.json maxBytes; re-set at a release, they do not fail a PR):",
  textTable([
    ["check", "size", "ceiling", "headroom"],
    ...ceilings.map(({ bytes, check }) => [
      check.name,
      formatBytes(bytes),
      formatBytes(check.maxBytes),
      formatBytes(check.maxBytes - bytes, { signed: true }),
    ]),
  ]),
];

if (process.env.SIZE_RECORD) {
  const sha = execFileSync("git", ["rev-parse", "HEAD"], {
    encoding: "utf8",
  }).trim();
  writeFileSync(
    process.env.SIZE_RECORD,
    `${JSON.stringify({ allowances: allowanceFiles.map(({ name }) => name), checks: head.checks, sha }, null, 2)}\n`,
  );
  console.log(`Wrote the size record for ${sha}.`);
}

const base = await findBase();
const failures = [];
const summary = ["### Bundle size (scripts/check-size.mjs)", "", base.note, ""];
console.log("== Bundle size (scripts/check-size.mjs)");
console.log(base.note);

if (base.record) {
  const allowances = collectAllowances({
    baseFiles: base.record.allowances ?? [],
    checkNames: budget.checks.map((check) => check.name),
    files: allowanceFiles,
  });
  failures.push(...allowances.errors);
  const rows = compareSizes({
    allowances: allowances.bytes,
    base: base.record,
    freeGrowthBytes,
    gzipGated: budget.checks
      .filter((check) => check.gateGzip)
      .map((check) => check.name),
    head,
  });
  const table = deltaTable(rows);
  const star = rows.find((row) => row.name.startsWith("* "));
  const headline = star?.delta
    ? `Every export, up front: ${formatBytes(star.delta, { signed: true })} (${star.delta < 0 ? "a saving" : "growth"}; free growth up to ${formatBytes(freeGrowthBytes)} per check).`
    : `No change to every export, up front (free growth up to ${formatBytes(freeGrowthBytes)} per check).`;
  console.log(`\n${textTable(table)}\n\n${headline}`);
  summary.push(markdownTable(table), "", headline);
  for (const row of rows.filter(({ status }) => status === "missing")) {
    const text = `Check "${row.name}" is on main but not in this change (renamed or removed), so its size is not compared. Say why in the PR body.`;
    console.log(
      inCi ? `::warning title=Size check missing::${text}` : `! ${text}`,
    );
    summary.push("", `**Warning:** ${text}`);
  }
  for (const file of allowances.files) {
    const line = `Allowance size-allowances/${file.name}: ${file.reason ?? "(no reason)"}`;
    console.log(line);
    summary.push("", line);
  }
  const over = rows.filter((row) => row.status === "over");
  if (over.length > 0) {
    failures.push(
      overMessage({
        allowanceFile: allowanceFileName(
          branchName(),
          base.record.allowances ?? [],
        ),
        freeGrowthBytes,
        over,
      }),
    );
  }
}

console.log(`\n${ceilingLines.join("\n")}`);
const overCeiling = ceilings.filter(({ over }) => over);
for (const { bytes, check } of overCeiling) {
  const text = `${check.name} is ${formatBytes(bytes)}, over its ${formatBytes(check.maxBytes)} ceiling. Re-set ceilings at a release; this does not fail the PR.`;
  console.log(inCi ? `::warning title=Size ceiling::${text}` : `! ${text}`);
}
summary.push(
  "",
  overCeiling.length > 0
    ? `Over a ceiling (warning only): ${overCeiling.map(({ check }) => check.name).join(", ")}.`
    : `All ${ceilings.length} checks are under their ceilings.`,
);

const { maxBytes: moduleMaxBytes, overrides = {} } = budget.perModule;
const oversized = head.modules
  .map((module) => ({
    ...module,
    maxBytes: overrides[module.file] ?? moduleMaxBytes,
  }))
  .filter(({ bytes, maxBytes }) => bytes > maxBytes);
console.log(
  `\nEvery module, up front (default cap ${formatBytes(moduleMaxBytes)}): ${head.modules.length} measured, largest:`,
);
for (const { bytes, file } of head.modules.slice(0, 5)) {
  console.log(`  ${file}  ${formatBytes(bytes)}`);
}
if (oversized.length > 0) {
  failures.push(
    [
      ...oversized
        .slice(0, 10)
        .map(
          ({ bytes, file, maxBytes }) =>
            `dist/${file}: loads ${formatBytes(bytes)} up front, over its ${formatBytes(maxBytes)} cap.`,
        ),
      ...(oversized.length > 10
        ? [`...and ${oversized.length - 10} more modules over the cap.`]
        : []),
      "Find what grew (esbuild --metafile) and fix it: load a heavy dependency with import() as CodeBlock does, and never import the package barrel from inside src. If the size is intended, add the module to perModule.skip with a reason and give its export a named check in scripts/size-budget.json.",
    ].join("\n"),
  );
}

if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary.join("\n")}\n`);
}

if (failures.length > 0) {
  console.error("\n✗ Bundle size check failed (scripts/check-size.mjs):");
  for (const failure of failures) console.error(failure);
  process.exit(1);
}
console.log(
  `\nBundle size check passed: ${budget.checks.length} checks against main, ${head.modules.length} modules under the cap.`,
);
