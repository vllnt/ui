import { expect, test } from "@playwright/test";

/**
 * A path ending in a file extension skips the middleware, so its first segment
 * reaches the `[locale]` segment as the locale. An unknown one has to be a 404,
 * not a 500 (#932). Only a production build answered 500; `next dev` already
 * answers 404.
 */
for (const pathname of [
  "/MIGRATION.md",
  "/unknown-page.txt",
  "/unknown/page.md",
]) {
  test(`${pathname} is a 404`, async ({ request }) => {
    const response = await request.get(pathname);

    expect(response.status()).toBe(404);
  });
}

test("the changelog links the migration guide on GitHub, not /MIGRATION.md", async ({
  page,
}) => {
  await page.goto("/changelog");

  await expect(page.locator('a[href="/MIGRATION.md"]')).toHaveCount(0);
  await expect(page.locator('a[href="./MIGRATION.md"]')).toHaveCount(0);
  await expect(
    page
      .locator(
        'a[href="https://github.com/vllnt/ui/blob/main/packages/ui/MIGRATION.md"]',
      )
      .first(),
  ).toBeAttached();
});
