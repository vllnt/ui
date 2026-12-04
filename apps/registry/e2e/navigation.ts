import { expect, type Locator, type Page } from "@playwright/test";

/**
 * How long a client navigation may take. On the CI dev server a click has
 * taken ~9 s to change the URL (slow RSC render, Fast Refresh from another
 * worker, preview iframes booting); a production server answers in well under
 * a second.
 */
const NAVIGATION_TIMEOUT = 15_000;

/** How long React may take to hydrate a link after the page loads. */
const HYDRATION_TIMEOUT = 10_000;

/**
 * Clicks `link` once React owns it, then waits for the client router to
 * reach `url`.
 *
 * A click that lands before hydration can be dropped, so the click waits for
 * React to attach the link's props (next/link's onClick lives there). It
 * clicks only once: re-clicking while a slow navigation is still in flight
 * fails for good once that navigation lands, because the link is gone.
 *
 * @param page - The page the link is on.
 * @param link - The link to click; it must resolve to one element.
 * @param url - The URL the click should reach.
 * @returns Once the page is at `url`.
 * @example
 * await followLink(page, page.getByRole("link", { name: "Button" }), "/components/button");
 */
export async function followLink(
  page: Page,
  link: Locator,
  url: RegExp | string,
): Promise<void> {
  await expect
    .poll(
      () =>
        link.evaluate((element) =>
          Object.keys(element).some((key) => key.startsWith("__reactProps$")),
        ),
      { message: "the link is hydrated", timeout: HYDRATION_TIMEOUT },
    )
    .toBe(true);
  await link.click();
  await expect(page).toHaveURL(url, { timeout: NAVIGATION_TIMEOUT });
}

/**
 * Serves every `/embed/*` preview as an empty page, for tests that never look
 * at the previews. On the dev server each catalog card's preview is its own
 * app that takes seconds to render, and a dozen of them mount as the catalog
 * scrolls, competing with the navigation under test.
 *
 * @param page - The page whose previews to stub, before it loads.
 * @returns Once the route is in place.
 * @example
 * await stubPreviews(page);
 */
export async function stubPreviews(page: Page): Promise<void> {
  await page.route("**/embed/**", (route) =>
    route.fulfill({ body: "", contentType: "text/html" }),
  );
}
