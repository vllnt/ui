import { expect, test } from "@playwright/test";

/*
 * TEMPORARY diagnostic for the brand-font layout-shift flake (#970). Removed
 * before the PR is ready. Logs which font URLs the old route glob matched on
 * the production build, then runs the new held-font measurement 16 times and
 * logs what shifted after the release. Never fails on the measurement.
 */

test("probe: which font requests the old glob matched", async ({ page }) => {
  const all: string[] = [];
  const matched: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "font") all.push(request.url());
  });
  await page.route("**/_next/static/media/*.woff2", async (route) => {
    matched.push(route.request().url());
    await route.continue();
  });
  await page.goto("/components/button");
  await page.evaluate(async () => document.fonts.ready);
  const strip = (url: string) => url.replace(/^https?:\/\/[^/]+/u, "");
  console.log(
    `GLOBPROBE ${JSON.stringify({ all: all.map(strip), matched: matched.map(strip) })}`,
  );
});

const FONT_FILE = /\/_next\/static\/media\/[^/?]+\.woff2(?:\?.*)?$/u;

for (let run = 0; run < 16; run += 1) {
  test(`probe: held-font measurement ${run}`, async ({ page }) => {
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
      const shifts: unknown[] = [];
      Object.assign(window, { layoutShifts: shifts });
      const describe = (node: Node | null | undefined): string =>
        node instanceof Element
          ? `${node.tagName}${node.getAttribute("data-slot") ? `[${node.getAttribute("data-slot")}]` : ""}`
          : String(node?.nodeName);
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const shift = entry as PerformanceEntry & {
            sources?: { node?: Node }[];
            value: number;
          };
          shifts.push({
            at: entry.startTime,
            nodes: (shift.sources ?? []).map((source) => describe(source.node)),
            value: shift.value,
          });
        }
      }).observe({ buffered: true, type: "layout-shift" });
    });
    await page.goto("/components/button", { waitUntil: "domcontentloaded" });
    await expect.poll(() => held).toBeGreaterThan(0);
    await expect.poll(() => page.evaluate(() => document.fonts.status)).toBe("loading");
    const from = await page.evaluate(() => performance.now());
    release();
    const result = await page.evaluate(async (start) => {
      await document.fonts.ready;
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
      const shifts = Reflect.get(window, "layoutShifts") as {
        at: number;
        nodes: string[];
        value: number;
      }[];
      const after = shifts.filter((item) => item.at >= start);
      return {
        after,
        before: shifts.length - after.length,
        loaded: document.fonts.check('400 1em "JetBrains Mono"'),
        total: after.reduce((sum, item) => sum + item.value, 0),
      };
    }, from);
    console.log(`HELDPROBE ${run} held=${held} ${JSON.stringify(result)}`);
  });
}
