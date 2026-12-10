import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import {
  buildAntiRegressionReport,
  evaluateAntiRegressionLedger,
  MINIMUM_MUTATIONS_BY_MODE,
  parseCliArgs,
  REQUIRED_PILLARS_BY_MODE,
} from "./verify-anti-regression.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function makePassingMutations(count) {
  return Array.from({ length: count }, (_, index) => ({
    caught: true,
    description: `Planted mutation #${index + 1}`,
    id: `mutation-${index + 1}`,
    layer: index < 5 ? 1 : index < 7 ? 2 : 3,
  }));
}

function makePassingInvariants(mode) {
  return REQUIRED_PILLARS_BY_MODE[mode].map((id) => ({
    durationMs: 100,
    id,
    layer: id === "api-contract" ? 1 : id === "demo-regression" ? 3 : 2,
    ok: true,
    summary: `${id} passed`,
  }));
}

describe("verify-anti-regression ledger & CLI", () => {
  it("passes when all required CI pillars pass and 7/7 mutations are caught", () => {
    const report = buildAntiRegressionReport({
      commitSha: "891e19d88d9c359410791ac072231f9a6215012f",
      invariants: makePassingInvariants("ci"),
      mode: "ci",
      mutationCases: makePassingMutations(MINIMUM_MUTATIONS_BY_MODE.ci),
    });

    assert.equal(report.verdict, "PASS");
    assert.equal(report.evaluation.ok, true);
    assert.equal(report.mutations.caught, 7);
    assert.equal(report.mutations.catchRate, 1);
  });

  it("passes when all required full pillars pass and 11/11 mutations are caught", () => {
    const report = buildAntiRegressionReport({
      commitSha: "891e19d88d9c359410791ac072231f9a6215012f",
      invariants: makePassingInvariants("full"),
      mode: "full",
      mutationCases: makePassingMutations(MINIMUM_MUTATIONS_BY_MODE.full),
    });

    assert.equal(report.verdict, "PASS");
    assert.equal(report.evaluation.ok, true);
    assert.equal(report.mutations.caught, 11);
    assert.equal(report.mutations.catchRate, 1);
  });

  it("fails closed when a planted mutation escapes", () => {
    const mutations = makePassingMutations(11);
    mutations[9] = {
      ...mutations[9],
      caught: false,
      id: "hostile-scroll-jump",
    };

    const report = buildAntiRegressionReport({
      commitSha: "891e19d88d9c359410791ac072231f9a6215012f",
      invariants: makePassingInvariants("full"),
      mode: "full",
      mutationCases: mutations,
    });

    assert.equal(report.verdict, "FAIL");
    assert.equal(report.evaluation.ok, false);
    assert.ok(
      report.evaluation.reasons.some((reason) =>
        reason.includes("Mutation catch rate below 100%"),
      ),
    );
    assert.ok(
      report.evaluation.reasons.some((reason) =>
        reason.includes("hostile-scroll-jump"),
      ),
    );
  });

  it("fails closed when a required pillar is missing or failed", () => {
    const missingPillar = evaluateAntiRegressionLedger({
      invariants: makePassingInvariants("full").filter(
        (entry) => entry.id !== "demo-regression",
      ),
      mode: "full",
      mutations: {
        cases: makePassingMutations(11),
        catchRate: 1,
        caught: 11,
        total: 11,
      },
    });
    assert.equal(missingPillar.ok, false);
    assert.equal(missingPillar.verdict, "FAIL");
    assert.ok(
      missingPillar.reasons.some((reason) =>
        reason.includes('Missing required pillar "demo-regression"'),
      ),
    );

    const failedPillar = evaluateAntiRegressionLedger({
      invariants: makePassingInvariants("ci").map((entry) =>
        entry.id === "next-consumer"
          ? { ...entry, ok: false, summary: "axe violation" }
          : entry,
      ),
      mode: "ci",
      mutations: {
        cases: makePassingMutations(7),
        catchRate: 1,
        caught: 7,
        total: 7,
      },
    });
    assert.equal(failedPillar.ok, false);
    assert.ok(
      failedPillar.reasons.some((reason) =>
        reason.includes('Pillar "next-consumer" failed'),
      ),
    );
  });

  it("fails closed when mutation count is below the mode floor", () => {
    const underCount = evaluateAntiRegressionLedger({
      invariants: makePassingInvariants("full"),
      mode: "full",
      mutations: {
        cases: makePassingMutations(7),
        catchRate: 1,
        caught: 7,
        total: 7,
      },
    });
    assert.equal(underCount.ok, false);
    assert.ok(
      underCount.reasons.some((reason) =>
        reason.includes("Too few planted mutations"),
      ),
    );
  });

  it("parses CLI flags and supports --help cleanly", () => {
    assert.equal(parseCliArgs([]).mode, "ci");
    assert.equal(parseCliArgs(["--full"]).mode, "full");
    assert.equal(parseCliArgs(["--mode=full"]).mode, "full");
    assert.throws(() => parseCliArgs(["--mode=bogus"]), /Invalid --mode/);

    const help = spawnSync(
      process.execPath,
      ["scripts/verify-anti-regression.mjs", "--help"],
      { cwd: repoRoot, encoding: "utf8" },
    );
    assert.equal(help.status, 0);
    assert.match(help.stdout, /--mode=ci\|full/);
    assert.match(help.stdout, /--report <path>/);
  });
});
