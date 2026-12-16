import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import manifest from "@/app/manifest";
import { registry } from "@/lib/registry";

/**
 * Site checks: the count claims on ui.vllnt.com stay consistent with the registry.
 *
 * The localized home copy (en and fr) restates the component count as prose,
 * and it drifted once while the homepage read the live count. The code
 * surfaces (app/manifest.ts and app/mcp/route.ts) derive the count from the
 * registry and cannot drift; this test pins the manifest to lock it in. The
 * changelog count is a library check, in `lib/component-count.test.ts`.
 */

const liveCount = registry.items.length;

const homeDirectory = path.join(process.cwd(), "content", "pages", "home");

describe("site component counts stay consistent with the registry", () => {
  it.each(["en", "fr"])(
    "every count claim in home/%s.mdx matches the live count",
    (locale) => {
      const mdx = readFileSync(
        path.join(homeDirectory, `${locale}.mdx`),
        "utf8",
      );
      const claims = [
        ...mdx.matchAll(/(\d+)(?=[^\n]{0,30}(?:components|composants))/g),
      ].map((entry) => Number(entry[1]));

      expect(
        claims.length,
        `home/${locale}.mdx has no detectable component-count claim`,
      ).toBeGreaterThan(0);
      claims.forEach((claim) => {
        expect(claim).toBe(liveCount);
      });
    },
  );

  it("the PWA manifest description states the live count", () => {
    expect(manifest().description).toContain(String(liveCount));
  });
});
