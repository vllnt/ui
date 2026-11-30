import { expect, test } from "@playwright/test";

for (const locale of ["en", "fr"]) {
  const prefix = locale === "en" ? "" : "/fr";

  test(`${locale}: Native discovery metadata is localized and canonical`, async ({
    page,
  }) => {
    await page.goto(`${prefix}/components?platform=native&ref=seo`);
    await expect(page).toHaveTitle(/React Native.*iOS.*Android/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      /0\.4\.0.*canary/,
    );
    // The native variant keeps its own title, but its canonical is the clean
    // catalog, so search engines index one page.
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      new RegExp(`${prefix}/components$`),
    );
    await expect(page.locator('link[hreflang="fr"]')).toHaveAttribute(
      "href",
      /\/fr\/components$/,
    );
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      "content",
      /React Native.*iOS.*Android/,
    );

    await page.goto(`${prefix}/components/button?platform=native&ref=seo`);
    await expect(page).toHaveTitle(/Button.*React.*React Native/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      /0\.4\.0.*npm/,
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      new RegExp(`${prefix}/components/button$`),
    );
    await expect(
      page.locator('meta[name="twitter:description"]'),
    ).toHaveAttribute("content", /0\.4\.0.*npm/);

    // A forwarded or crawler-added query never reaches the canonical URL.
    await page.goto(`${prefix}/components/button?component=x&platform=web`);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      new RegExp(`${prefix}/components/button$`),
    );
    await page.goto(`${prefix}/components?platform=web&component=x`);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      new RegExp(`${prefix}/components$`),
    );

    await page.goto(`${prefix}/components/mdx-content`);
    await expect(page).not.toHaveTitle(/React Native/);
    await expect(page.locator('meta[name="description"]')).not.toHaveAttribute(
      "content",
      /React Native/,
    );

    await page.goto(`${prefix}/docs/installation?platform=native`);
    await expect(page).toHaveTitle(/React Native.*0\.4\.0/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      new RegExp(`${prefix}/docs/installation$`),
    );
    await expect(
      page.locator('main a[href$="/components?platform=native"]').first(),
    ).toHaveAttribute("href", `${prefix}/components?platform=native`);

    await page.goto(`${prefix}/docs/installation`);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      new RegExp(`${prefix}/docs/installation$`),
    );
  });
}
