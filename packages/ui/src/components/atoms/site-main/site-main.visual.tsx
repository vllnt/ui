import { expect, test } from "@playwright/experimental-ct-react";

import { SiteMainPage } from "./site-main.visual.fixture";

test("activating the skip link scrolls to and focuses main", async ({
  mount,
  page,
}) => {
  await mount(<SiteMainPage />);
  const skipLink = page.getByRole("link", { name: "Skip to main content" });
  const main = page.getByRole("main");
  const originalUrl = page.url();
  const historyLength = await page.evaluate(() => history.length);

  try {
    // A same-fragment link still navigates to its target without adding history.
    // replaceState sets up that URL without scrolling or focusing the target.
    await page.evaluate(() => history.replaceState(history.state, "", "#main"));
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
  } finally {
    await page.evaluate(
      (url) => history.replaceState(history.state, "", url),
      originalUrl,
    );
    expect(await page.evaluate(() => history.length)).toBe(historyLength);
  }
});
