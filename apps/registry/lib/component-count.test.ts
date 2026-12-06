import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";
import { z } from "zod";

import { readRenderedChangelog } from "@/lib/changelog-fragments";

/**
 * Regression guard for component-count drift in the changelog.
 *
 * The non-deprecated items of `registry.json` are the single source of truth
 * for the number of shipped components. The changelog restates it as prose, and it once drifted to a
 * stale 225 while the registry grew to 309. This test fails the moment the
 * newest changelog snapshot diverges from the registry, so adding a component
 * also updates the changelog. `app/component-count.test.ts` checks the site's
 * own count claims.
 */

/** Deprecated items stay in registry.json but are not counted as shipped. */
const liveCount = z
  .object({ items: z.array(z.object({ stability: z.string().optional() })) })
  .parse(
    JSON.parse(readFileSync(path.join(process.cwd(), "registry.json"), "utf8")),
  )
  .items.filter((item) => item.stability !== "deprecated").length;

const repoRoot = path.join(process.cwd(), "..", "..");

describe("component count stays consistent with the registry", () => {
  it("the newest CHANGELOG component-count snapshot matches the live count", () => {
    // The count snapshot lives in the newest section that declares one:
    // [Unreleased] (a changelog.d/ fragment) while changes are pending, or the
    // dated release section after a release cut. The rendered file is
    // newest-first, so the first match is the current snapshot.
    const changelog = readRenderedChangelog(repoRoot, ".");
    const match = /total component count:\s*\*\*(\d+)\*\*/i.exec(changelog);
    expect(
      match,
      "CHANGELOG.md is missing a 'Total component count' line",
    ).not.toBeNull();
    expect(Number(match?.[1])).toBe(liveCount);
  });
});
