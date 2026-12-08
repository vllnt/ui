import { expect } from "@playwright/experimental-ct-react";
import { test } from "../../../../playwright/ct";

import { SiteMainPage } from "./site-main.visual.fixture";

test("activating the skip link scrolls to and focuses main", async ({
  mount,
  page,
}) => {
  await mount(<SiteMainPage />);
  const skipLink = page.getByRole("link", { name: "Skip to main content" });
  const main = page.getByRole("main");
  // Playwright disposes this test's isolated context, including its history.
  const historyLength = await page.evaluate(() => history.length);

  expect(new URL(page.url()).hash).toBe("");
  await expect(skipLink).toHaveAttribute("href", "#main");
  await expect(main).not.toBeFocused();
  await expect(main).not.toBeInViewport();

  await page.keyboard.press("Tab");
  await expect(skipLink).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/#main$/);
  expect(await page.evaluate(() => history.length)).toBe(historyLength + 1);
  await expect(main).toBeInViewport();
  await expect(main).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Read more" })).toBeFocused();
});
