import { expect, type Page, test } from "@playwright/test";

/**
 * The theme's font stack starts with "JetBrains Mono". The site serves the
 * faces itself, so a component page and an embed render in it, with no font
 * request to another host, and the swap from the fallback face moves nothing.
 */

const PAGES = ["/components/button", "/embed/button"] as const;
const WEIGHTS = ["400", "500", "600"] as const;

type FontState = {
  readonly checks: Record<string, boolean>;
  readonly family: string;
  readonly loaded: string[];
};

async function readFonts(page: Page): Promise<FontState> {
  return page.evaluate(async (weights) => {
    await document.fonts.ready;
    await Promise.all(
      weights.map((weight) =>
        document.fonts.load(`${weight} 1em "JetBrains Mono"`),
      ),
    );
    return {
      checks: Object.fromEntries(
        weights.map((weight) => [
          weight,
          document.fonts.check(`${weight} 1em "JetBrains Mono"`),
        ]),
      ),
      family: getComputedStyle(document.body).fontFamily,
      loaded: [...document.fonts]
        .filter(
          (face) =>
            face.family.replaceAll('"', "") === "JetBrains Mono" &&
            face.status === "loaded",
        )
        .map((face) => face.weight)
        .sort(),
    };
  }, WEIGHTS);
}

for (const path of PAGES) {
  test(`${path} renders in the self-hosted JetBrains Mono`, async ({
    page,
  }) => {
    const fontRequests: string[] = [];
    page.on("request", (request) => {
      if (request.resourceType() === "font") fontRequests.push(request.url());
    });

    await page.goto(path);
    const fonts = await readFonts(page);

    expect(fonts.family).toMatch(
      /^"?JetBrains Mono"?, "?JetBrains Mono Fallback"?,/u,
    );
    expect(fonts.checks).toEqual({ 400: true, 500: true, 600: true });
    expect(fonts.loaded).toEqual(["400", "500", "600"]);

    const origin = new URL(page.url()).origin;
    expect(fontRequests.length).toBeGreaterThan(0);
    for (const url of fontRequests) {
      expect(new URL(url).origin).toBe(origin);
      // A production build adds `?dpl=<deploymentId>` (deploy-skew protection).
      expect(new URL(url).pathname).toMatch(/^\/_next\/static\/media\/.+\.woff2$/u);
    }
  });
}

test("the swap to JetBrains Mono shifts no layout", async ({ page }) => {
  await page.route("**/_next/static/media/*.woff2", async (route) => {
    await new Promise((resolve) => {
      setTimeout(resolve, 800);
    });
    await route.continue();
  });
  await page.addInitScript(() => {
    const shifts: number[] = [];
    Object.assign(window, { layoutShifts: shifts });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if ("value" in entry && typeof entry.value === "number") {
          shifts.push(entry.value);
        }
      }
    }).observe({ buffered: true, type: "layout-shift" });
  });

  await page.goto("/components/button");
  await page.evaluate(async () => document.fonts.ready);
  await page.waitForTimeout(500);
  const shift = await page.evaluate(() => {
    const shifts: unknown = Reflect.get(window, "layoutShifts");
    return Array.isArray(shifts)
      ? shifts.reduce((total: number, value: number) => total + value, 0)
      : Number.NaN;
  });

  expect(shift).toBeLessThan(0.001);
});
