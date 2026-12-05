import { test } from "@playwright/test";

/*
 * TEMPORARY diagnostic for the brand-font layout-shift flake (#970). Runs the
 * measurement of brand-font.spec.ts 16 times and logs what shifted and when,
 * next to the font load events. Never fails. Removed before the PR is ready.
 */

for (let run = 0; run < 16; run += 1) {
  test(`probe ${run}`, async ({ page }) => {
    await page.route("**/_next/static/media/*.woff2", async (route) => {
      await new Promise((resolve) => {
        setTimeout(resolve, 800);
      });
      await route.continue();
    });
    await page.addInitScript(() => {
      const log: unknown[] = [];
      Object.assign(window, { probeLog: log });
      const describe = (node: Node | null | undefined): string => {
        if (!(node instanceof Element)) return String(node?.nodeName);
        const slot = node.getAttribute("data-slot");
        const cls = (node.getAttribute("class") ?? "").slice(0, 60);
        return `${node.tagName}${slot ? `[${slot}]` : ""}.${cls}`;
      };
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const shift = entry as PerformanceEntry & {
            sources?: {
              currentRect: DOMRectReadOnly;
              node?: Node;
              previousRect: DOMRectReadOnly;
            }[];
            value: number;
          };
          log.push({
            at: Math.round(entry.startTime),
            kind: "shift",
            sources: (shift.sources ?? []).map((source) => ({
              from: `${Math.round(source.previousRect.x)},${Math.round(source.previousRect.y)} ${Math.round(source.previousRect.width)}x${Math.round(source.previousRect.height)}`,
              node: describe(source.node),
              to: `${Math.round(source.currentRect.x)},${Math.round(source.currentRect.y)} ${Math.round(source.currentRect.width)}x${Math.round(source.currentRect.height)}`,
            })),
            value: Number(shift.value.toFixed(5)),
          });
        }
      }).observe({ buffered: true, type: "layout-shift" });
      document.fonts.addEventListener("loadingdone", (event) => {
        log.push({
          at: Math.round(performance.now()),
          faces: (event as FontFaceSetLoadEvent).fontfaces.map(
            (face) => `${face.family} ${face.weight}`,
          ),
          kind: "fonts-done",
        });
      });
      addEventListener("load", () => {
        log.push({ at: Math.round(performance.now()), kind: "load" });
      });
    });

    await page.goto("/components/button");
    const marks = await page.evaluate(async () => {
      const gotoAt = Math.round(performance.now());
      const statusAtGoto = document.fonts.status;
      await document.fonts.ready;
      return { gotoAt, readyAt: Math.round(performance.now()), statusAtGoto };
    });
    await page.waitForTimeout(500);
    const result = await page.evaluate(() => ({
      endAt: Math.round(performance.now()),
      log: Reflect.get(window, "probeLog"),
    }));
    const total = (result.log as { kind: string; value?: number }[])
      .filter((item) => item.kind === "shift")
      .reduce((sum, item) => sum + (item.value ?? 0), 0);
    console.log(
      `SHIFTPROBE ${run} total=${total.toFixed(5)} ${JSON.stringify({ ...marks, ...result })}`,
    );
  });
}
