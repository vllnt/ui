import { expect } from "@playwright/experimental-ct-react";
import { test } from "../../../../playwright/ct";

import { THEME_PRESET_STORAGE_KEY } from "../../../lib/theme-presets";

import { ThemePresetDocument } from "./theme-preset-provider.visual.fixture";

for (const preset of ["dracula", "nord"]) {
  test(`a fresh document first paints with the persisted ${preset} preset`, async ({
    mount,
    page,
  }) => {
    const fixture = await mount(<ThemePresetDocument />);
    const body = await fixture.getAttribute("data-visit-html");
    if (!body) throw new Error("Missing server-rendered document");

    const root = page.locator("html");
    expect(await root.getAttribute("data-theme")).toBeNull();
    const originalValue = await page.evaluate(
      ({ key, value }) => {
        const original = localStorage.getItem(key);
        localStorage.setItem(key, value);
        return original;
      },
      { key: THEME_PRESET_STORAGE_KEY, value: preset },
    );

    const visit = new URL("theme-preset-visit", page.url()).href;
    try {
      await page.route(visit, (route) =>
        route.fulfill({ body, contentType: "text/html" }),
      );

      await page.goto(visit);
      await expect(
        page.getByRole("heading", { name: "Preset preview" }),
      ).toBeVisible();
      await expect(root).toHaveAttribute("data-theme", preset);
      await expect
        .poll(() =>
          page.evaluate(() => {
            const firstPaint = performance.getEntriesByName(
              "first-paint",
              "paint",
            )[0];
            // Chromium's startTime can include the delay before presentation.
            if (
              !firstPaint ||
              !("paintTime" in firstPaint) ||
              typeof firstPaint.paintTime !== "number"
            ) {
              return null;
            }
            const paintTime = firstPaint.paintTime;

            const change = performance
              .getEntriesByName("theme-preset-change", "mark")
              .findLast((entry) => entry.startTime <= paintTime);
            return change instanceof PerformanceMark
              ? (change.detail as unknown)
              : null;
          }),
        )
        .toBe(preset);
    } finally {
      await page.unroute(visit);
      await page.evaluate(
        ({ key, value }) => {
          if (value === null) localStorage.removeItem(key);
          else localStorage.setItem(key, value);
        },
        { key: THEME_PRESET_STORAGE_KEY, value: originalValue },
      );
    }
  });
}
