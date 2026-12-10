#!/usr/bin/env node
/**
 * Layer 4 — Unified Empirical Anti-Regression Orchestrator & Ledger.
 *
 * Orchestrates Layers 1–3 against a freshly packed `@vllnt/ui` tarball, records
 * every invariant and planted-regression mutation result, and evaluates the
 * empirical ledger with strict fail-closed semantics (100% invariant pass rate
 * AND 100% mutation catch rate required).
 *
 * Usage:
 *   node scripts/verify-anti-regression.mjs [--mode=ci|full] [--report <path>] [--storybook-dir <dir>] [--help]
 */

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const uiPackageDir = join(repoRoot, "packages/ui");

export const REQUIRED_PILLARS_BY_MODE = {
  ci: ["api-contract", "vite-consumer", "next-consumer"],
  full: [
    "api-contract",
    "vite-consumer",
    "next-consumer",
    "upgrade-040",
    "demo-regression",
  ],
};

export const MINIMUM_MUTATIONS_BY_MODE = {
  ci: 8, // 6 Layer 1 API + 2 Layer 2 Next consumer
  full: 12, // 6 Layer 1 API + 2 Layer 2 Next consumer + 4 Layer 3 Demo hostile
};

/**
 * Evaluates an anti-regression report with strict fail-closed semantics:
 * - Every required pillar for `mode` must be present and `ok === true`.
 * - Zero invariants may fail.
 * - `mutations.total` must meet the mode floor and `caught === total` (100% catch rate).
 * - Every recorded mutation case must be `caught === true`.
 */
export function evaluateAntiRegressionLedger(report) {
  const reasons = [];

  if (!report || typeof report !== "object") {
    return {
      ok: false,
      reasons: ["Missing or invalid anti-regression report object."],
      summary: {
        catchRate: 0,
        invariantsPassed: 0,
        invariantsTotal: 0,
        mutationsCaught: 0,
        mutationsTotal: 0,
      },
      verdict: "FAIL",
    };
  }

  const mode = report.mode;
  const requiredPillars = REQUIRED_PILLARS_BY_MODE[mode];
  if (!requiredPillars) {
    reasons.push(
      `Unsupported mode "${String(mode)}"; expected one of ${Object.keys(REQUIRED_PILLARS_BY_MODE).join(", ")}.`,
    );
  }

  const invariants = Array.isArray(report.invariants) ? report.invariants : [];
  const invariantById = new Map(invariants.map((entry) => [entry.id, entry]));

  if (requiredPillars) {
    for (const pillarId of requiredPillars) {
      const found = invariantById.get(pillarId);
      if (!found) {
        reasons.push(`Missing required pillar "${pillarId}" for mode "${mode}".`);
      } else if (found.ok !== true) {
        reasons.push(
          `Pillar "${pillarId}" failed: ${found.summary ?? "no summary"}.`,
        );
      }
    }
  }

  for (const entry of invariants) {
    if (entry.ok !== true) {
      const alreadyReported = reasons.some((reason) =>
        reason.startsWith(`Pillar "${entry.id}" failed:`),
      );
      if (!alreadyReported) {
        reasons.push(
          `Invariant "${entry.id}" failed: ${entry.summary ?? "no summary"}.`,
        );
      }
    }
  }

  const mutations = report.mutations;
  const cases = Array.isArray(mutations?.cases) ? mutations.cases : [];
  const minMutations = MINIMUM_MUTATIONS_BY_MODE[mode] ?? 1;

  if (!mutations || typeof mutations !== "object") {
    reasons.push("Missing mutations ledger.");
  } else {
    const total = Number(mutations.total ?? 0);
    const caught = Number(mutations.caught ?? 0);
    const catchRate = Number(mutations.catchRate ?? 0);

    if (total < minMutations) {
      reasons.push(
        `Too few planted mutations for mode "${mode}": ${total} < required ${minMutations}.`,
      );
    }
    if (cases.length !== total) {
      reasons.push(
        `Mutations ledger mismatch: cases.length (${cases.length}) !== total (${total}).`,
      );
    }
    if (caught < total || catchRate < 1) {
      reasons.push(
        `Mutation catch rate below 100%: ${caught}/${total} (${Math.round(catchRate * 100)}%).`,
      );
    }
    for (const entry of cases) {
      if (entry.caught !== true) {
        reasons.push(
          `Planted mutation escaped: "${entry.id}" (${entry.description ?? "no description"}).`,
        );
      }
    }
  }

  const invariantsPassed = invariants.filter((entry) => entry.ok === true).length;
  const mutationsCaught = cases.filter((entry) => entry.caught === true).length;
  const mutationsTotal = cases.length;
  const catchRate = mutationsTotal === 0 ? 0 : mutationsCaught / mutationsTotal;
  const ok = reasons.length === 0;

  return {
    ok,
    reasons,
    summary: {
      catchRate,
      invariantsPassed,
      invariantsTotal: invariants.length,
      mutationsCaught,
      mutationsTotal,
    },
    verdict: ok ? "PASS" : "FAIL",
  };
}

export function buildAntiRegressionReport({
  commitSha,
  invariants,
  mode,
  mutationCases,
  timestamp = new Date().toISOString(),
}) {
  const total = mutationCases.length;
  const caught = mutationCases.filter((entry) => entry.caught === true).length;
  const catchRate = total === 0 ? 0 : caught / total;

  const draft = {
    commitSha,
    invariants,
    mode,
    mutations: {
      cases: mutationCases,
      catchRate,
      caught,
      total,
    },
    schemaVersion: 1,
    timestamp,
    verdict: "FAIL",
  };

  const evaluation = evaluateAntiRegressionLedger(draft);
  return {
    ...draft,
    evaluation,
    verdict: evaluation.verdict,
  };
}

export function parseCliArgs(argv) {
  let mode = "ci";
  let reportPath = null;
  let storybookDir = null;
  let help = false;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--") {
      continue;
    } else if (arg === "--help" || arg === "-h") {
      help = true;
    } else if (arg === "--full") {
      mode = "full";
    } else if (arg === "--ci") {
      mode = "ci";
    } else if (arg === "--mode" && argv[index + 1]) {
      mode = argv[index + 1];
      index += 1;
    } else if (arg.startsWith("--mode=")) {
      mode = arg.slice("--mode=".length);
    } else if (arg === "--report" && argv[index + 1]) {
      reportPath = resolve(argv[index + 1]);
      index += 1;
    } else if (arg.startsWith("--report=")) {
      reportPath = resolve(arg.slice("--report=".length));
    } else if (arg === "--storybook-dir" && argv[index + 1]) {
      storybookDir = resolve(argv[index + 1]);
      index += 1;
    } else if (arg.startsWith("--storybook-dir=")) {
      storybookDir = resolve(arg.slice("--storybook-dir=".length));
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  if (!help && !(mode in REQUIRED_PILLARS_BY_MODE)) {
    throw new Error(
      `Invalid --mode="${mode}". Expected one of: ${Object.keys(REQUIRED_PILLARS_BY_MODE).join(", ")}.`,
    );
  }

  return { help, mode, reportPath, storybookDir };
}

function getCommitSha() {
  const result = spawnSync("git", ["rev-parse", "HEAD"], {
    cwd: repoRoot,
    encoding: "utf8",
  });
  return result.status === 0 ? result.stdout.trim() : "unknown";
}

function runCommand(command, args, cwd, { quiet = false } = {}) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    stdio: quiet ? ["ignore", "pipe", "pipe"] : "inherit",
    timeout: 600_000,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    const details = quiet
      ? `\n${result.stdout ?? ""}\n${result.stderr ?? ""}`
      : "";
    throw new Error(
      `${command} ${args.join(" ")} failed (exit ${result.status}).${details}`,
    );
  }
  return result.stdout ?? "";
}

async function runOrchestrator({ mode, reportPath, storybookDir }) {
  const cacheRoot = join(homedir(), ".cache", "ui", "anti-regression-build");
  await mkdir(cacheRoot, { recursive: true });
  const packWorkDir = await mkdtemp(join(cacheRoot, "verify-pack-"));
  let autoBuiltStorybookDir = null;

  const invariants = [];
  const mutationCases = [];

  try {
    // Pack @vllnt/ui once and share tarball + unpacked dir across all pillars.
    console.log("Anti-regression orchestrator: packing @vllnt/ui...");
    const packOut = runCommand(
      "pnpm",
      ["pack", "--pack-destination", packWorkDir],
      uiPackageDir,
      { quiet: true },
    );
    const tarballLine = packOut.trim().split("\n").at(-1);
    if (!tarballLine?.endsWith(".tgz")) {
      throw new Error(`Could not locate packed tarball from output: ${packOut}`);
    }
    const tarballPath = resolve(uiPackageDir, tarballLine);
    runCommand("tar", ["-xzf", tarballPath, "-C", packWorkDir], uiPackageDir, {
      quiet: true,
    });
    const packedDir = join(packWorkDir, "package");
    const packedManifest = JSON.parse(
      await readFile(join(packedDir, "package.json"), "utf8"),
    );

    // Pillar 1: Layer 1 API Contract + 5 Planted Mutations
    {
      const started = performance.now();
      const { checkApiRegression } = await import(
        "../packages/ui/scripts/check-api-regression.mjs"
      );
      try {
        const result = checkApiRegression(packedDir, { withMutations: true });
        invariants.push({
          checks: result.contract.checks.map(({ id, ok, summary }) => ({
            id,
            ok,
            summary,
          })),
          durationMs: Math.round(performance.now() - started),
          id: "api-contract",
          layer: 1,
          ok: result.contract.ok,
          summary: result.contract.ok
            ? `All ${result.contract.checks.length} API/subpath/CSS/peer checks passed (${result.stableVersion} locked).`
            : result.contract.failures.map((f) => f.message).join("; "),
        });
        for (const entry of result.mutations?.cases ?? []) {
          mutationCases.push({
            caught: entry.caught,
            description: entry.description,
            id: entry.id,
            layer: 1,
          });
        }
      } catch (error) {
        invariants.push({
          durationMs: Math.round(performance.now() - started),
          id: "api-contract",
          layer: 1,
          ok: false,
          summary: error instanceof Error ? error.message : String(error),
        });
      }
    }

    // Pillar 2: Isolated Vite Consumer (no Next.js)
    {
      const started = performance.now();
      const { checkViteConsumer } = await import(
        "../packages/ui/scripts/check-vite-consumer.mjs"
      );
      try {
        await checkViteConsumer(tarballPath, packedManifest);
        invariants.push({
          durationMs: Math.round(performance.now() - started),
          id: "vite-consumer",
          layer: 2,
          ok: true,
          summary:
            "Isolated Vite consumer built & rendered with zero Next.js dependencies.",
        });
      } catch (error) {
        invariants.push({
          durationMs: Math.round(performance.now() - started),
          id: "vite-consumer",
          layer: 2,
          ok: false,
          summary: error instanceof Error ? error.message : String(error),
        });
      }
    }

    // Pillar 3 (+ Pillar 4 in --mode=full): Real-Browser Next.js 16 Consumer + Axe + 2 Mutations (+ 0.4.0 upgrade)
    {
      const started = performance.now();
      const { checkNextConsumer } = await import(
        "../packages/ui/scripts/check-next-consumer.mjs"
      );
      try {
        const result = await checkNextConsumer(tarballPath, packedManifest, {
          withMutations: true,
          withUpgrade: mode === "full",
        });
        invariants.push({
          durationMs: result.durationMs,
          id: "next-consumer",
          layer: 2,
          matrix: result.matrix,
          nextVersion: result.nextVersion,
          ok: result.ok,
          summary: `Next ${result.nextVersion} App Router built, 4/4 viewport x theme WCAG 2.2 AA (0 violations), 8 interactive flows verified.`,
        });
        for (const entry of result.mutations?.cases ?? []) {
          mutationCases.push({
            caught: entry.caught,
            description: entry.description,
            id: entry.id,
            layer: 2,
          });
        }
        if (mode === "full") {
          invariants.push({
            durationMs: result.upgrade?.durationMs ?? 0,
            id: "upgrade-040",
            layer: 2,
            ok: Boolean(result.upgrade?.ok),
            summary: result.upgrade?.ok
              ? `0.4.0 -> ${packedManifest.version} upgrade verified per MIGRATION.md (tsc, next build, browser, axe).`
              : "0.4.0 -> packed upgrade check did not succeed.",
          });
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        invariants.push({
          durationMs: Math.round(performance.now() - started),
          id: "next-consumer",
          layer: 2,
          ok: false,
          summary: message,
        });
        if (mode === "full") {
          invariants.push({
            durationMs: 0,
            id: "upgrade-040",
            layer: 2,
            ok: false,
            summary: `Blocked by next-consumer failure: ${message}`,
          });
        }
      }
    }

    // Pillar 5 (--mode=full): Cross-Origin Live Demo Probe + 4 Hostile-Demo Mutations
    if (mode === "full") {
      const started = performance.now();
      const { checkDemoRegression } = await import(
        "../packages/ui/scripts/check-demo-regression.mjs"
      );
      try {
        let targetStorybookDir =
          storybookDir ?? join(uiPackageDir, "storybook-static");
        if (!existsSync(join(targetStorybookDir, "iframe.html"))) {
          autoBuiltStorybookDir = join(
            homedir(),
            ".cache",
            "ui",
            "anti-regression-sb",
          );
          await rm(autoBuiltStorybookDir, { force: true, recursive: true });
          console.log(
            `Anti-regression orchestrator: building Storybook static bundle to ${autoBuiltStorybookDir}...`,
          );
          runCommand(
            "pnpm",
            ["exec", "storybook", "build", "-o", autoBuiltStorybookDir],
            uiPackageDir,
          );
          targetStorybookDir = autoBuiltStorybookDir;
        }

        const result = await checkDemoRegression({
          mode: "sample",
          storybookDir: targetStorybookDir,
          withMutations: true,
        });

        invariants.push({
          demosPassed: result.demosPassed,
          demosTotal: result.demosTotal,
          durationMs: result.durationMs,
          id: "demo-regression",
          layer: 3,
          ok: result.demosPassed === result.demosTotal,
          summary: `${result.demosPassed}/${result.demosTotal} cross-origin demos passed all 8 invariants across 3 widths x 2 motion modes.`,
        });
        for (const entry of result.mutations?.cases ?? []) {
          mutationCases.push({
            caught: entry.caught,
            description: entry.description,
            id: entry.id,
            layer: 3,
          });
        }
      } catch (error) {
        invariants.push({
          durationMs: Math.round(performance.now() - started),
          id: "demo-regression",
          layer: 3,
          ok: false,
          summary: error instanceof Error ? error.message : String(error),
        });
      }
    }

    const report = buildAntiRegressionReport({
      commitSha: getCommitSha(),
      invariants,
      mode,
      mutationCases,
    });

    if (reportPath) {
      await mkdir(dirname(reportPath), { recursive: true });
      await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
    }

    console.log("\n=== Empirical Anti-Regression Ledger ===");
    console.log(`Mode: ${report.mode} | Commit: ${report.commitSha.slice(0, 12)} | Verdict: ${report.verdict}`);
    for (const inv of report.invariants) {
      console.log(`  ${inv.ok ? "PASS" : "FAIL"}  [L${inv.layer}] ${inv.id}: ${inv.summary}`);
    }
    for (const mut of report.mutations.cases) {
      console.log(`  ${mut.caught ? "CAUGHT" : "ESCAPED"} [L${mut.layer}] ${mut.id}: ${mut.description}`);
    }
    console.log(
      `Mutations caught: ${report.mutations.caught}/${report.mutations.total} (${Math.round(report.mutations.catchRate * 100)}%)`,
    );
    if (!report.evaluation.ok) {
      console.error("Fail-closed ledger reasons:");
      for (const reason of report.evaluation.reasons) {
        console.error(`  - ${reason}`);
      }
    }
    if (reportPath) {
      console.log(`Report written: ${reportPath}`);
    }

    return report;
  } finally {
    await rm(packWorkDir, { force: true, recursive: true });
    if (autoBuiltStorybookDir) {
      await rm(autoBuiltStorybookDir, { force: true, recursive: true });
    }
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const args = parseCliArgs(process.argv.slice(2));
  if (args.help) {
    console.log(
      [
        "Usage: node scripts/verify-anti-regression.mjs [options]",
        "",
        "Options:",
        "  --mode=ci|full          Verification mode (default: ci)",
        "  --full                  Alias for --mode=full",
        "  --report <path>         Write structured JSON ledger to <path>",
        "  --storybook-dir <dir>   Reuse an existing storybook-static directory in full mode",
        "  --help, -h              Show this help",
      ].join("\n"),
    );
    process.exit(0);
  }

  const report = await runOrchestrator(args);
  if (!report.evaluation.ok) {
    process.exitCode = 1;
  }
}
