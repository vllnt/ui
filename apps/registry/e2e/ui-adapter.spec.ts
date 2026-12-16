import { expect, type Page, test } from "@playwright/test";

import { followLink, stubPreviews } from "./navigation";

/**
 * The root layout wraps the site in `NextAdapter` (`@vllnt/ui/adapters/next`),
 * so a library link navigates on the client. A marker on `window` survives a
 * client navigation and disappears with a full page load.
 */
async function markDocument(page: Page): Promise<void> {
  await page.evaluate(() => {
    Reflect.set(globalThis, "__nav", 1);
  });
}

async function documentMarker(page: Page): Promise<unknown> {
  return page.evaluate(() => Reflect.get(globalThis, "__nav"));
}

test.beforeEach(async ({ page }) => {
  await stubPreviews(page);
});

test("an AdapterLink navigates on the client through NextAdapter", async ({
  page,
}) => {
  await page.goto("/docs");
  await markDocument(page);

  await followLink(
    page,
    page
      .getByRole("navigation", { name: "Documentation pages" })
      .getByRole("link", { name: "Installation" }),
    "/docs/installation",
  );

  await expect(
    page.getByRole("heading", { level: 1, name: /Installation/ }),
  ).toBeVisible();
  expect(await documentMarker(page)).toBe(1);
});

test("a site header link navigates on the client", async ({ page }) => {
  await page.goto("/");
  await markDocument(page);

  await followLink(
    page,
    page
      .getByRole("navigation", { name: "Primary" })
      .getByRole("link", { name: "Docs", exact: true }),
    "/docs",
  );

  await expect(
    page.getByRole("heading", { level: 1, name: "Documentation" }),
  ).toBeVisible();
  expect(await documentMarker(page)).toBe(1);
});
