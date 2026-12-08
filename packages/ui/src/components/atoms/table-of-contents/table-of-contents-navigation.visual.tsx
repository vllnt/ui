import { expect } from "@playwright/experimental-ct-react";
import { test } from "../../../../playwright/ct";

import { TableOfContentsPage } from "./table-of-contents-navigation.visual.fixture";

test.use({
  contextOptions: { reducedMotion: "no-preference" },
  viewport: { height: 800, width: 1440 },
});

test("scrolls smoothly to a heading and tracks the section reached by scrolling", async ({
  mount,
  page,
}) => {
  expect(
    await page.evaluate(
      () => matchMedia("(prefers-reduced-motion: no-preference)").matches,
    ),
  ).toBe(true);
  await mount(<TableOfContentsPage />);
  const navigation = page.getByRole("navigation");
  const activeButtons = navigation.locator("button.font-medium");
  const setup = navigation.getByRole("button", { name: "Setup" });
  const setupHeading = page.getByRole("heading", { name: "Setup" });
  const examplesHeading = page.getByRole("heading", { name: "Examples" });
  const start = await page.evaluate(() => window.scrollY);

  expect(start).toBe(0);
  await expect(activeButtons).toHaveText(["Overview"]);
  await expect(setupHeading).not.toBeInViewport();

  const headingTop = (element: Element): number =>
    element.getBoundingClientRect().top;
  const overviewTop = await page
    .getByRole("heading", { name: "Overview" })
    .evaluate(headingTop);
  const setupTop = await setupHeading.evaluate(headingTop);
  const examplesTop = await examplesHeading.evaluate(headingTop);
  const destination = setupTop - overviewTop;

  const scroll = await page.evaluateHandle(() => {
    const positions: number[] = [];
    const record = (): void => {
      positions.push(window.scrollY);
    };
    window.addEventListener("scroll", record);
    return {
      positions,
      stop: () => window.removeEventListener("scroll", record),
    };
  });

  try {
    await setup.click();
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBe(destination);
    const intermediate = await scroll.evaluate(({ positions }) => positions);
    expect(
      new Set(
        intermediate.filter(
          (position) => position > start && position < destination,
        ),
      ).size,
    ).toBeGreaterThan(1);
    await expect(setupHeading).toBeInViewport();
    await expect(activeButtons).toHaveText(["Setup"]);
  } finally {
    await scroll.evaluate(({ stop }) => stop());
    await scroll.dispose();
  }

  // A wheel scroll moves to Examples without activating another TOC button.
  await page.mouse.move(100, 300);
  await page.mouse.wheel(0, examplesTop - setupTop);
  await expect(examplesHeading).toBeInViewport();
  await expect(activeButtons).toHaveText(["Examples"]);
});
