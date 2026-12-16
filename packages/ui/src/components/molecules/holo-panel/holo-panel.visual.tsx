import { createRequire } from "node:module";

import { expect } from "@playwright/experimental-ct-react";
import type { Page } from "playwright";

import { test } from "../../../../playwright/ct";

import {
  DepthRow,
  FourDeepStack,
  PhaseStack,
} from "./holo-panel.visual.fixture";

const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

const MODES = [
  {
    feature: "prefers-reduced-transparency",
    name: "reduced transparency",
    value: "reduce",
  },
  { feature: "prefers-contrast", name: "more contrast", value: "more" },
  { feature: "forced-colors", name: "forced colors", value: "active" },
] as const;

const LEVELS = ["level-1", "level-2", "level-3", "level-4"] as const;

const DEPTH_LIFT = [
  ["depth-z-0", 0],
  ["depth-z-1", 2],
  ["depth-z-2", 8],
  ["depth-z-3", 16],
  ["depth-z-4", 32],
] as const;

async function emulate(
  page: Page,
  feature: string,
  value: string,
): Promise<void> {
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setEmulatedMedia", {
    features: [{ name: feature, value }],
  });
  const active = await page.evaluate(
    ([name, setting]) => matchMedia(`(${name}: ${setting})`).matches,
    [feature, value],
  );
  expect(active).toBe(true);
}

/** The test id (or tag) of every element that draws a backdrop blur, outermost first. */
async function blurred(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll("*"))
      .filter((element) => getComputedStyle(element).backdropFilter !== "none")
      .map((element) => element.getAttribute("data-testid") ?? element.tagName),
  );
}

async function axeViolations(page: Page): Promise<string[]> {
  await page.addScriptTag({ path: axePath });
  return page.evaluate(async () => {
    const results = await window.axe.run(document.body, {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
      },
    });
    return results.violations.map(({ id }) => id);
  });
}

test.describe("HoloPanel glass layers", () => {
  test("a four-deep stack blurs three panels and draws the fourth solid", async ({
    mount,
    page,
  }) => {
    await mount(<FourDeepStack />);
    await expect(page.getByTestId("level-4")).toBeVisible();

    expect(await blurred(page)).toEqual(["level-1", "level-2", "level-3"]);
    await expect(page.getByTestId("level-4")).toHaveAttribute("data-capped", "");
    await expect(page.getByTestId("level-4")).toHaveAttribute(
      "data-material",
      "solid",
    );
    for (const id of ["level-1", "level-2", "level-3"]) {
      await expect(page.getByTestId(id)).not.toHaveAttribute("data-capped", "");
    }
  });

  test("every level keeps its own heading and name", async ({ mount, page }) => {
    await mount(<FourDeepStack />);

    await expect(page.getByRole("region", { name: "Quote" })).toBeVisible();
    for (const [name, level] of [
      ["Report", 2],
      ["Finding", 3],
      ["Source", 4],
      ["Quote", 5],
    ] as const) {
      await expect(page.getByRole("heading", { level, name })).toBeVisible();
    }
  });

  test("a four-deep stack fits a phone and has no axe violations", async ({
    mount,
    page,
  }) => {
    await page.setViewportSize({ height: 844, width: 390 });
    await mount(<FourDeepStack />);
    await expect(page.getByTestId("level-4")).toBeVisible();

    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(await axeViolations(page)).toEqual([]);
  });

  for (const mode of MODES) {
    test(`${mode.name} draws every panel solid and readable`, async ({
      mount,
      page,
    }) => {
      await emulate(page, mode.feature, mode.value);
      await mount(<FourDeepStack />);
      await expect(page.getByTestId("level-4")).toBeVisible();

      expect(await blurred(page)).toEqual([]);
      for (const id of LEVELS) {
        await expect(page.getByTestId(id)).not.toHaveCSS(
          "border-top-style",
          "none",
        );
      }
      await expect(page.getByRole("heading", { name: "Report" })).toBeVisible();
      await expect(page.getByText("Quote body")).toBeVisible();
    });
  }
});

test.describe("HoloPanel phase", () => {
  test("a screen reader hears the phase, and the body is busy only while it loads or streams", async ({
    mount,
    page,
  }) => {
    await mount(<PhaseStack />);

    for (const [name, text] of [
      ["Loading panel", "Loading"],
      ["Streaming panel", "Streaming"],
    ] as const) {
      const panel = page.getByRole("region", { name });
      await expect(panel.locator('[aria-busy="true"]')).toHaveCount(1);
      await expect(panel).not.toHaveAttribute("aria-busy");
      await expect(panel.getByRole("status")).toHaveText(text);
    }

    const ready = page.getByRole("region", { name: "Ready panel" });
    await expect(ready.locator('[aria-busy="true"]')).toHaveCount(0);
    await expect(ready.getByRole("status")).toHaveText("Ready");
  });

  test("an error shows its message in an alert and the panel stays readable", async ({
    mount,
    page,
  }) => {
    await mount(<PhaseStack />);

    const failed = page.getByRole("region", { name: "Failed panel" });
    await expect(failed.getByRole("alert")).toHaveText(
      "The source did not answer.",
    );
    await expect(failed).toHaveAttribute("data-error-code", "timeout");
    await expect(failed.locator('[aria-busy="true"]')).toHaveCount(0);
    await expect(failed.getByText("Partial text")).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
  });
});

test.describe("HoloPanel depth", () => {
  test("each depth role lifts the panel by its offset and no more", async ({
    mount,
    page,
  }) => {
    await mount(<DepthRow />);
    await expect(page.getByTestId("depth-z-4")).toBeVisible();

    const tops: number[] = [];
    for (const [id] of DEPTH_LIFT) {
      const box = await page.getByTestId(id).boundingBox();
      expect(box, id).not.toBeNull();
      tops.push(box?.y ?? Number.NaN);
    }
    const flat = tops[0] ?? Number.NaN;
    DEPTH_LIFT.forEach(([id, lift], index) => {
      expect(flat - (tops[index] ?? Number.NaN), id).toBeCloseTo(lift, 0);
    });
    expect(await blurred(page)).toHaveLength(5);
  });
});
