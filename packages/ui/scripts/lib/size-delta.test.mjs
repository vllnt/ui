import assert from "node:assert/strict";
import { test } from "node:test";

import {
  allowanceFileName,
  collectAllowances,
  compareSizes,
  deltaTable,
  markdownTable,
  measureChecks,
  overMessage,
  pickRecordArtifact,
} from "./size-delta.mjs";

const STAR = "* (every export, up front)";
const checkNames = ["Button", STAR];
const record = (button, star) => ({
  checks: {
    Button: { bytes: button, gzipBytes: Math.round(button / 3) },
    [STAR]: { bytes: star, gzipBytes: Math.round(star / 3) },
  },
});

test("growth up to the free amount passes with no file edit", () => {
  const rows = compareSizes({
    base: record(1000, 50_000),
    freeGrowthBytes: 512,
    head: record(1000, 50_200),
  });
  assert.deepEqual(
    rows.map((row) => [row.name, row.delta, row.status]),
    [
      ["Button", 0, "ok"],
      [STAR, 200, "ok"],
    ],
  );
});

test("two PRs of +200 B each pass one after the other", () => {
  const main = record(1000, 50_000);
  const afterFirst = record(1000, 50_200);
  const second = record(1000, 50_400);
  for (const [base, head] of [
    [main, afterFirst],
    [afterFirst, second],
  ]) {
    const rows = compareSizes({ base, freeGrowthBytes: 512, head });
    assert.ok(rows.every((row) => row.status !== "over"));
  }
});

test("growth past the free amount fails and names the allowance file", () => {
  const rows = compareSizes({
    base: record(1000, 50_000),
    freeGrowthBytes: 512,
    head: record(1000, 55_120),
  });
  const over = rows.filter((row) => row.status === "over");
  assert.deepEqual(
    over.map((row) => row.name),
    [STAR],
  );
  const message = overMessage({
    allowanceFile: allowanceFileName("t3/add-chart"),
    freeGrowthBytes: 512,
    over,
  });
  assert.match(message, /packages\/ui\/size-allowances\/t3-add-chart\.json/);
  assert.match(message, /"\* \(every export, up front\)": 5200/);
});

test("an allowance this change adds lets the growth pass", () => {
  const allowances = collectAllowances({
    baseFiles: [],
    checkNames,
    files: [
      {
        json: { bytes: { [STAR]: 5200 }, reason: "Adds the Chart export." },
        name: "t3-add-chart.json",
      },
    ],
  });
  assert.deepEqual(allowances.errors, []);
  const rows = compareSizes({
    allowances: allowances.bytes,
    base: record(1000, 50_000),
    freeGrowthBytes: 512,
    head: record(1000, 55_120),
  });
  assert.ok(rows.every((row) => row.status !== "over"));
  assert.equal(rows[1].allowed, 5200);
});

test("allowances already on main do not count again", () => {
  const old = {
    json: { bytes: { [STAR]: 9000 }, reason: "An earlier PR." },
    name: "t3-old.json",
  };
  const allowances = collectAllowances({
    baseFiles: ["t3-old.json"],
    checkNames,
    files: [old],
  });
  assert.deepEqual(allowances.bytes, {});
  const rows = compareSizes({
    allowances: allowances.bytes,
    base: record(1000, 50_000),
    freeGrowthBytes: 512,
    head: record(1000, 55_120),
  });
  assert.equal(rows[1].status, "over");
});

test("a bad allowance file fails with a fix", () => {
  const { errors } = collectAllowances({
    baseFiles: [],
    checkNames,
    files: [
      { json: { bytes: { Buton: 100, [STAR]: -1 } }, name: "x.json" },
      { json: null, name: "broken.json" },
    ],
  });
  assert.equal(errors.length, 5);
  assert.match(errors.join("\n"), /"reason" must say why/);
  assert.match(errors.join("\n"), /"Buton" is not a check name/);
  assert.match(errors.join("\n"), /positive whole number/);
  assert.match(errors.join("\n"), /broken\.json: "bytes" must map/);
});

test("a shrink passes and shows the saving", () => {
  const rows = compareSizes({
    base: record(1000, 50_000),
    freeGrowthBytes: 512,
    head: record(900, 49_000),
  });
  assert.deepEqual(
    rows.map((row) => [row.delta, row.status]),
    [
      [-100, "saved"],
      [-1000, "saved"],
    ],
  );
  const table = deltaTable(rows);
  assert.equal(table[2][3], "-1,000 B");
  assert.match(markdownTable(table), /\| \\\* \(every export, up front\) \|/);
});

test("a check main does not have yet is new and not gated", () => {
  const rows = compareSizes({
    base: { checks: {} },
    freeGrowthBytes: 512,
    head: record(1000, 50_000),
  });
  assert.ok(rows.every((row) => row.status === "new"));
});

test("allowance file names come from the branch", () => {
  assert.equal(
    allowanceFileName("t3/per-pr-size-delta"),
    "t3-per-pr-size-delta.json",
  );
  assert.equal(allowanceFileName(""), "my-branch.json");
});

const SHA = "a".repeat(40);
const artifact = (workflowRun, overrides = {}) => ({
  expired: false,
  name: `size-report-${SHA}`,
  workflow_run: {
    head_repository_id: 1,
    head_sha: SHA,
    id: 7,
    repository_id: 1,
    ...workflowRun,
  },
  ...overrides,
});

test("main's record must come from a run of this repository on that commit", () => {
  const mainPush = artifact({ id: 1 });
  const prRun = artifact({ head_sha: "b".repeat(40), id: 2 });
  const forkNamedMain = artifact({ head_repository_id: 99, id: 3 });
  const expired = artifact({ id: 4 }, { expired: true });
  const otherName = artifact({ id: 5 }, { name: "size-report-other" });

  assert.equal(pickRecordArtifact([prRun], SHA), null);
  assert.equal(pickRecordArtifact([forkNamedMain], SHA), null);
  assert.equal(pickRecordArtifact([expired, otherName], SHA), null);
  assert.equal(
    pickRecordArtifact([prRun, forkNamedMain, expired, mainPush], SHA),
    mainPush,
  );
});

test("a base without a new check's export leaves the check out", async () => {
  const checks = [{ name: "Button" }, { name: "NewThing" }];
  const measureOne = async ({ name }) => {
    if (name === "NewThing") {
      throw new Error(
        'Build failed with 1 error:\nentry.js:1:9: ERROR: No matching export in "dist/index.js" for import "NewThing"',
      );
    }
    return { bytes: 10, gzipBytes: 5 };
  };
  const base = await measureChecks(checks, measureOne, {
    skipMissingExports: true,
  });
  assert.deepEqual(Object.keys(base), ["Button"]);
  const rows = compareSizes({
    base: { checks: base },
    freeGrowthBytes: 512,
    head: {
      checks: {
        Button: { bytes: 10, gzipBytes: 5 },
        NewThing: { bytes: 99, gzipBytes: 9 },
      },
    },
  });
  assert.deepEqual(
    rows.map((row) => [row.name, row.status]),
    [
      ["Button", "ok"],
      ["NewThing", "new"],
    ],
  );
  await assert.rejects(measureChecks(checks, measureOne), /No matching export/);
  const broken = async () => {
    throw new Error("Could not resolve react");
  };
  await assert.rejects(
    measureChecks(checks, broken, { skipMissingExports: true }),
    /Could not resolve/,
  );
});

test("a check main has but this change lacks is reported as missing", () => {
  const rows = compareSizes({
    base: record(1000, 50_000),
    freeGrowthBytes: 512,
    head: { checks: { [STAR]: { bytes: 50_000, gzipBytes: 1 } } },
  });
  const missing = rows.find((row) => row.name === "Button");
  assert.equal(missing.status, "missing");
  assert.match(deltaTable(rows)[2].join(" "), /MISSING: renamed or removed/);
});

test("an allowance name main already has gets a number", () => {
  assert.equal(
    allowanceFileName("t3/add-chart", ["t3-add-chart.json"]),
    "t3-add-chart-2.json",
  );
  assert.equal(
    allowanceFileName("t3/add-chart", [
      "t3-add-chart.json",
      "t3-add-chart-2.json",
    ]),
    "t3-add-chart-3.json",
  );
});

test("a gzip-gated check fails on gzip growth past the free amount", () => {
  const base = {
    checks: {
      Button: { bytes: 1000, gzipBytes: 400 },
      Select: { bytes: 1000, gzipBytes: 400 },
    },
  };
  const head = {
    checks: {
      Button: { bytes: 1400, gzipBytes: 1000 },
      Select: { bytes: 1400, gzipBytes: 1000 },
    },
  };
  const rows = compareSizes({
    base,
    freeGrowthBytes: 512,
    gzipGated: ["Select"],
    head,
  });
  assert.deepEqual(
    rows.map((row) => [row.name, row.delta, row.gzipDelta, row.status]),
    [
      ["Button", 400, 600, "ok"],
      ["Select", 400, 600, "over"],
    ],
  );
  const message = overMessage({
    allowanceFile: "t3-x.json",
    freeGrowthBytes: 512,
    over: rows.filter((row) => row.status === "over"),
  });
  assert.match(message, /Select: \+400 B, gzip \+600 B \(allowed \+512 B\)/);
  assert.match(message, /"Select": 600/);
});

test("a gzip-gated check passes when raw and gzip stay within the allowance", () => {
  const rows = compareSizes({
    allowances: { Select: 2000 },
    base: { checks: { Select: { bytes: 1000, gzipBytes: 400 } } },
    freeGrowthBytes: 512,
    gzipGated: ["Select"],
    head: { checks: { Select: { bytes: 2900, gzipBytes: 1100 } } },
  });
  assert.equal(rows[0].status, "ok");
});
