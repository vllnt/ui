import { expect, test } from "@playwright/experimental-ct-react";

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
  const active = /\bfont-medium\b/;
  const overview = page.getByRole("button", { name: "Overview" });
  const setup = page.getByRole("button", { name: "Setup" });
  const examples = page.getByRole("button", { name: "Examples" });
  const setupHeading = page.getByRole("heading", { name: "Setup" });
  const examplesHeading = page.getByRole("heading", { name: "Examples" });
  const start = await page.evaluate(() => window.scrollY);

  expect(start).toBe(0);
  await expect(overview).toHaveClass(active);
  await expect(setup).not.toHaveClass(active);
  await expect(setupHeading).not.toBeInViewport();
  await expect(examples).not.toHaveClass(active);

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
    await expect(setup).toHaveClass(active);
    await expect(overview).not.toHaveClass(active);
  } finally {
    await scroll.evaluate(({ stop }) => stop());
    await scroll.dispose();
  }

  // A wheel scroll moves to Examples without activating another TOC button.
  await page.mouse.move(100, 300);
  await page.mouse.wheel(0, examplesTop - setupTop);
  await expect(examplesHeading).toBeInViewport();
  await expect(examples).toHaveClass(active);
  await expect(setup).not.toHaveClass(active);
});
