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
      expect(new URL(url).pathname).toMatch(
        /^\/_next\/static\/media\/.+\.woff2$/u,
      );
    }
  });
}

/** A font file of the site, with or without the `?dpl=` a production build adds. */
const FONT_FILE = /\/_next\/static\/media\/[^/?]+\.woff2(?:\?.*)?$/u;

test("the swap to JetBrains Mono shifts no layout", async ({ page }) => {
  // Hold every font file until the page has rendered in the fallback face.
  // The swap then happens when the test releases them, and only the shifts
  // from that moment on are counted. A fixed delay and a fixed window raced:
  // on the production build the old glob missed the `?dpl=` URLs, the fonts
  // arrived undelayed, and a later swap landed in or out of the window.
  let release = (): void => undefined;
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  let held = 0;
  await page.route(FONT_FILE, async (route) => {
    held += 1;
    await released;
    await route.continue();
  });
  await page.addInitScript(() => {
    const shifts: { at: number; value: number }[] = [];
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if ("value" in entry && typeof entry.value === "number") {
          shifts.push({ at: entry.startTime, value: entry.value });
        }
      }
    });
    Object.assign(window, {
      layoutShiftObserver: observer,
      layoutShifts: shifts,
    });
    observer.observe({ buffered: true, type: "layout-shift" });
  });

  await page.goto("/components/button", { waitUntil: "domcontentloaded" });
  await expect
    .poll(() => held, { message: "font files held" })
    .toBeGreaterThan(0);
  await expect
    .poll(() => page.evaluate(() => document.fonts.status), {
      message: "JetBrains Mono is still loading: the page shows the fallback",
    })
    .toBe("loading");
  // A layout shift moves what was painted: release only once the page shows
  // its text in the fallback face.
  await expect
    .poll(
      () =>
        page.evaluate(() =>
          performance
            .getEntriesByType("paint")
            .some((entry) => entry.name === "first-contentful-paint"),
        ),
      { message: "the page has painted its text in the fallback face" },
    )
    .toBe(true);

  const from = await page.evaluate(() => performance.now());
  release();
  const shift = await page.evaluate(async (start) => {
    await document.fonts.ready;
    // Lay out the swap, then take the shifts the observer has not delivered
    // yet: it reports them asynchronously, and the window is short.
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    if (!document.fonts.check('400 1em "JetBrains Mono"')) return Number.NaN;
    const observer: unknown = Reflect.get(window, "layoutShiftObserver");
    const shifts: unknown = Reflect.get(window, "layoutShifts");
    if (!(observer instanceof PerformanceObserver) || !Array.isArray(shifts)) {
      return Number.NaN;
    }
    for (const entry of observer.takeRecords()) {
      if ("value" in entry && typeof entry.value === "number") {
        shifts.push({ at: entry.startTime, value: entry.value });
      }
    }
    return shifts
      .filter((item: { at: number }) => item.at >= start)
      .reduce(
        (total: number, item: { value: number }) => total + item.value,
        0,
      );
  }, from);

  expect(shift).toBeLessThan(0.001);
});
