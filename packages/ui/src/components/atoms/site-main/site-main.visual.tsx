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
  const start = page.url();
  expect(new URL(start).hash).toBe("");
  await expect(skipLink).toHaveAttribute("href", "#main");
  await expect(main).not.toBeFocused();
  await expect(main).not.toBeInViewport();

  await page.keyboard.press("Tab");
  await expect(skipLink).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/#main$/);
  await expect(main).toBeInViewport();
  await expect(main).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Read more" })).toBeFocused();

  // Chromium can evict an older entry when the shared CT page reaches its
  // history limit. Back and Forward verify the new entry even at that limit.
  await page.goBack();
  await expect(page).toHaveURL(start);
  await page.goForward();
  await expect(page).toHaveURL(/#main$/);
});
