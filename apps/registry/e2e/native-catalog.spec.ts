import { expect, type Page, test } from "@playwright/test";

import { followLink, stubPreviews } from "./navigation";

const LOCALES = [
  {
    filter: "Filter by implementation",
    heading: "React Native components",
    locale: "en",
    native: "Native",
    prefix: "",
  },
  {
    filter: "Filtrer par implementation",
    heading: "Composants React Native",
    locale: "fr",
    native: "Natif",
    prefix: "/fr",
  },
] as const;

/** The component pages a catalog page links to, as slugs. */
async function cardSlugs(page: Page): Promise<string[]> {
  const hrefs = await page
    .locator('[data-slot="page-content"] a[href*="/components/"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
  const slugs = hrefs.flatMap((href) => {
    const match = /\/components\/([^/?#]+)\?platform=native$/.exec(href ?? "");
    return match?.[1] ? [match[1]] : [];
  });

  return [...new Set(slugs)].sort();
}

for (const { filter, heading, locale, native, prefix } of LOCALES) {
  test.describe(`${locale}: /components/native`, () => {
    test("is its own self-canonical page listing native components", async ({
      page,
    }) => {
      const response = await page.goto(`${prefix}/components/native`);

      expect(response?.status()).toBe(200);
      await expect(page).toHaveURL(`${prefix}/components/native`);
      await expect(
        page.getByRole("heading", { level: 1, name: heading }),
      ).toBeVisible();
      await expect(page).toHaveTitle(/React Native.*iOS.*Android/);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        new RegExp(`${prefix}/components/native$`),
      );
      await expect(page.locator('link[hreflang="en"]')).toHaveAttribute(
        "href",
        /[^r]\/components\/native$/,
      );
      await expect(page.locator('link[hreflang="fr"]')).toHaveAttribute(
        "href",
        /\/fr\/components\/native$/,
      );
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
        "content",
        /\/api\/og\?/,
      );

      const nativeSlugs = await cardSlugs(page);
      expect(nativeSlugs).toContain("button");
      expect(nativeSlugs).not.toContain("mdx-content");

      // The route shows the list the platform filter shows, and that filter
      // now names the route as its canonical.
      const filtered = await page.goto(
        `${prefix}/components?platform=native&ref=e2e`,
      );
      // A dev-server error page has no cards: name it, not an empty list.
      expect(filtered?.status()).toBe(200);
      expect(await cardSlugs(page)).toEqual(nativeSlugs);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        new RegExp(`${prefix}/components/native$`),
      );
      await expect(page.locator('link[hreflang="fr"]')).toHaveCount(0);
    });

    test("no catalog link points at the ?platform=native twin", async ({
      page,
      request,
    }) => {
      const twin = /href="[^"]*\/components\?platform=native[^"]*"/;
      const nativeRoute = `${prefix}/components/native`;

      for (const path of [`${prefix}/components`, nativeRoute]) {
        // The server HTML is what crawlers follow; the page is what users click.
        const html = await (await request.get(path)).text();
        expect(html).not.toMatch(twin);

        await page.goto(path);
        await expect(
          page
            .getByRole("navigation", { name: filter })
            .getByRole("link", { exact: true, name: native }),
        ).toHaveAttribute("href", nativeRoute);
        await expect(
          page.locator('a[href*="/components?platform=native"]'),
        ).toHaveCount(0);
      }
    });

    test("a user opens a native component from the route", async ({ page }) => {
      await stubPreviews(page);
      await page.request.get(`${prefix}/components/button?platform=native`);
      await page.goto(`${prefix}/components/native`);
      const button = page
        .locator(
          `[data-slot="page-content"] a[href="${prefix}/components/button?platform=native"]`,
        )
        .first();

      await followLink(
        page,
        button,
        `${prefix}/components/button?platform=native`,
      );
      await expect(page.getByRole("heading", { level: 1 })).toContainText(
        "Button",
      );
    });

    test("a platform query does not swap the route for a component page", async ({
      page,
    }) => {
      for (const platform of ["native", "web"]) {
        const response = await page.goto(
          `${prefix}/components/native?platform=${platform}`,
        );

        expect(response?.status()).toBe(200);
        await expect(
          page.getByRole("heading", { level: 1, name: heading }),
        ).toBeVisible();
      }
    });

    for (const width of [390, 1280]) {
      test(`logs no console or page errors at ${width} px`, async ({
        page,
      }) => {
        const problems: string[] = [];
        page.on("console", (message) => {
          if (message.type() === "error") problems.push(message.text());
        });
        page.on("pageerror", (error) => {
          problems.push(error.message);
        });

        await page.setViewportSize({ height: 900, width });
        await page.goto(`${prefix}/components/native`);
        await expect(
          page.getByRole("heading", { level: 1, name: heading }),
        ).toBeVisible();
        await page.waitForLoadState("networkidle");

        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);
        expect(problems).toEqual([]);
      });
    }

    test("answers Accept: text/markdown with the native list", async ({
      request,
    }) => {
      const response = await request.get(`${prefix}/components/native`, {
        headers: { accept: "text/markdown" },
        maxRedirects: 0,
      });
      const body = await response.text();

      expect(response.status()).toBe(200);
      expect(response.headers()["content-type"]).toMatch(/^text\/markdown/);
      expect(body).toMatch(/^# React Native components/);
      expect(body).toContain(`${prefix}/components/button)`);
      expect(body).not.toContain(`${prefix}/components/mdx-content)`);
    });
  });
}

test("the sitemap lists the route in both locales", async ({ request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();

  expect(sitemap).toMatch(/<loc>[^<]*[^r]\/components\/native<\/loc>/);
  expect(sitemap).toMatch(/<loc>[^<]*\/fr\/components\/native<\/loc>/);
  expect(sitemap).not.toContain("platform=native");
});

test("/en/components/native settles on the unprefixed URL", async ({
  request,
}) => {
  const response = await request.get("/en/components/native", {
    maxRedirects: 0,
  });

  expect(response.status()).toBe(308);
  expect(response.headers()["location"]).toMatch(
    /^\/components\/native$|\/\/[^/]+\/components\/native$/,
  );
});
