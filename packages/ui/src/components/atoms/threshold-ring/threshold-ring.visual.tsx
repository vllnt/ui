import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { ThresholdRing } from "./threshold-ring";

test.describe("ThresholdRing Visual", () => {
  test("default", async ({ mount }) => {
    const component = await mount(
      <div className="flex items-center gap-4 bg-muted/30 p-6">
        <ThresholdRing centerLabel="32%" tone="success" value={0.32} />
        <ThresholdRing
          centerLabel="68%"
          threshold={0.7}
          tone="warn"
          value={0.68}
        />
        <ThresholdRing
          centerLabel="92%"
          threshold={0.7}
          tone="danger"
          value={0.92}
        />
      </div>,
    );
    await expectRendered(component);
  });

  for (const scheme of ["light", "dark"] as const) {
    test(`keeps the notch readable on the neutral arc in ${scheme} mode`, async ({
      mount,
      page,
    }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.evaluate((dark) => {
        document.documentElement.classList.toggle("dark", dark);
      }, scheme === "dark");
      const component = await mount(
        <div className="bg-background p-6">
          <ThresholdRing threshold={0.5} tone="neutral" value={0.8} />
        </div>,
      );
      await expectRendered(component);
      const ratios = await page.evaluate(() => {
        const rgb = (element: Element): number[] => {
          const canvas = document.createElement("canvas");
          canvas.width = 1;
          canvas.height = 1;
          const context = canvas.getContext("2d");
          if (!context) throw new Error("no 2d canvas");
          context.fillStyle = getComputedStyle(element).stroke;
          context.fillRect(0, 0, 1, 1);
          return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
        };
        const luminance = (colour: number[]): number => {
          const [red = 0, green = 0, blue = 0] = colour.map((channel) => {
            const value = channel / 255;
            return value <= 0.04045
              ? value / 12.92
              : ((value + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
        };
        const ratio = (first: Element, second: Element): number => {
          const [high = 0, low = 0] = [
            luminance(rgb(first)),
            luminance(rgb(second)),
          ].sort((a, b) => b - a);
          return (high + 0.05) / (low + 0.05);
        };
        const pick = (selector: string): Element => {
          const found = document.querySelector(selector);
          if (!found) throw new Error(`missing ${selector}`);
          return found;
        };
        const gap = pick("[data-threshold-ring-tick-gap]");
        const mark = pick("[data-threshold-ring-tick]");
        const arc = pick("[data-threshold-ring-arc]");
        const track = pick("circle:not([data-threshold-ring-arc])");
        return {
          gapOnArc: ratio(gap, arc),
          markOnGap: ratio(mark, gap),
          markOnTrack: ratio(mark, track),
          markOnArc: ratio(mark, arc),
        };
      });
      expect(ratios.markOnGap).toBeGreaterThanOrEqual(3);
      expect(ratios.gapOnArc).toBeGreaterThanOrEqual(3);
      expect(ratios.markOnTrack).toBeGreaterThanOrEqual(3);
      expect(ratios.markOnArc).toBeLessThan(1.1);
    });
  }
});
