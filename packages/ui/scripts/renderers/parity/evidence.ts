import assert from "node:assert/strict";

import caseManifest from "../../../test/fixtures/renderers/react/cases.json" with { type: "json" };

export type Environment = {
  viewport: { width: number; height: number };
  theme: "light" | "dark";
  glass: "off" | "on";
  deviceScaleFactor: number;
};

export type EnvironmentResult = Environment & {
  status: "passed" | "skipped" | "failed";
  caseCount: number;
  caseIds: string[];
  differingPixels: number;
};

// The evidence contract stays independent of the list the browser runner iterates.
const expectedEnvironments = [
  "1280x800/light/off/1", "1280x800/light/on/1",
  "1280x800/dark/off/1", "1280x800/dark/on/1",
  "390x844/light/off/1", "390x844/light/on/1",
  "390x844/dark/off/1", "390x844/dark/on/1",
].sort();

export function parityVerdict(results: readonly EnvironmentResult[]) {
  const identities = results.map(({ viewport, theme, glass, deviceScaleFactor }) =>
    [`${viewport.width}x${viewport.height}`, theme, glass, deviceScaleFactor].join("/"),
  );
  assert.deepEqual(identities.toSorted(), expectedEnvironments,
    "[environment-coverage] Expected exactly the eight required environments.");

  const expectedIds = caseManifest.ids.toSorted();
  for (const [index, result] of results.entries()) {
    const label = identities[index];
    assert.equal(result.status, "passed", `[environment-status] ${label} did not pass.`);
    assert.equal(result.differingPixels, 0, `[environment-status] ${label} has differing pixels.`);
    assert.equal(result.caseCount, caseManifest.counts.total, `[case-coverage] ${label} case count.`);
    assert.deepEqual(result.caseIds.toSorted(), expectedIds, `[case-coverage] ${label} case ids.`);
  }
  return "passed";
}

export function verifyRevision(git: (...args: string[]) => string, expected?: string) {
  const actual = git("rev-parse", "HEAD");
  assert.equal(git("status", "--porcelain=v1", "--untracked-files=all"), "",
    "[checkout] Renderer verification requires a clean checkout.");
  if (expected !== undefined) {
    assert.equal(actual, expected, "[checkout] HEAD changed during renderer verification.");
  }
  return actual;
}
