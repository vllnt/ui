import { expect, test } from "@playwright/experimental-ct-react";

import { THEME_PRESET_STORAGE_KEY } from "../../../lib/theme-presets";

import { ThemePresetDocument } from "./theme-preset-provider.visual.fixture";

test("a fresh document paints with the persisted preset", async ({
  mount,
  page,
}) => {
  const fixture = await mount(<ThemePresetDocument />);
  const body = await fixture.getAttribute("data-visit-html");
  if (!body) throw new Error("Missing server-rendered document");

  const root = page.locator("html");
  const preset = "dracula";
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
          if (!firstPaint) return null;

          const change = performance
            .getEntriesByName("theme-preset-change", "mark")
            .findLast((entry) => entry.startTime <= firstPaint.startTime);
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
