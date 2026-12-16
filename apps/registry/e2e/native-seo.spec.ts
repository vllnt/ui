import { readFileSync } from "node:fs";

import { expect, test } from "@playwright/test";

type Messages = {
  pages: {
    component: { nativeMetaDescription: string };
    components: { nativeMetaDescription: string };
  };
};

function loadMessages(locale: string): Messages {
  return JSON.parse(
    readFileSync(
      new URL(`../messages/${locale}.json`, import.meta.url),
      "utf8",
    ),
  ) as Messages;
}

/**
 * The page text a message template produces: each `{placeholder}` matches any
 * text, so the spec reads the copy from `messages/` and cannot drift from it.
 */
function fromTemplate(template: string): RegExp {
  const source = template
    .split(/\{\w+\}/u)
    .map((part) => part.replace(/[$()*+.?[\\\]^{|}]/gu, "\\$&"))
    .join(".+");
  return new RegExp(source, "u");
}

for (const locale of ["en", "fr"]) {
  const prefix = locale === "en" ? "" : "/fr";

  test(`${locale}: Native discovery metadata is localized and canonical`, async ({
    page,
  }) => {
    const { component, components } = loadMessages(locale).pages;
    await page.goto(`${prefix}/components?platform=native&ref=seo`);
    await expect(page).toHaveTitle(/React Native.*iOS.*Android/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      fromTemplate(components.nativeMetaDescription),
    );
    // The native variant keeps its own title, and its canonical is the native
    // catalog route, which carries the hreflang alternates.
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      new RegExp(`${prefix}/components/native$`),
    );
    await expect(page.locator('link[hreflang="fr"]')).toHaveCount(0);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      "content",
      /React Native.*iOS.*Android/,
    );

    await page.goto(`${prefix}/components/button?platform=native&ref=seo`);
    await expect(page).toHaveTitle(/Button.*React.*React Native/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      fromTemplate(component.nativeMetaDescription),
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      new RegExp(`${prefix}/components/button$`),
    );
    await expect(
      page.locator('meta[name="twitter:description"]'),
    ).toHaveAttribute("content", fromTemplate(component.nativeMetaDescription));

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
    await expect(page).toHaveTitle(/React Native/);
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
