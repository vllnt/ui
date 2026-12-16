import { readFileSync } from "node:fs";

import { expect, test } from "@playwright/test";

import { followLink, stubPreviews } from "./navigation";

type StructuredData = {
  readonly "@graph"?: StructuredData[];
  readonly "@type"?: string;
  readonly itemListElement?: { item: string }[];
  readonly url?: string;
};

function flattenStructuredData(content: string): StructuredData[] {
  const document = JSON.parse(content) as StructuredData | StructuredData[];
  const nodes = Array.isArray(document) ? document : [document];
  return nodes.flatMap((node) =>
    node["@graph"] ? flattenStructuredData(JSON.stringify(node["@graph"])) : node,
  );
}

const nativeComponents = (
  JSON.parse(
    readFileSync(
      new URL("../../../packages/ui-native/registry.json", import.meta.url),
      "utf8",
    ),
  ) as { components: { name: string }[] }
).components.map((component) => component.name);
// Native modules with no web component (parity.json `nativeOnly`, e.g. Icon,
// Stack, Spacer) have no catalog page: the catalog previews the web pairing.
const nativeOnlyNames = new Set(
  (
    JSON.parse(
      readFileSync(
        new URL("../../../packages/ui-native/parity.json", import.meta.url),
        "utf8",
      ),
    ) as { nativeOnly: { name: string }[] }
  ).nativeOnly.map((entry) => entry.name),
);
const catalogNativeComponents = nativeComponents.filter(
  (name) => !nativeOnlyNames.has(name),
);

test.describe("platform-aware component discovery", () => {
  test("redirects the retired native route to the native catalog", async ({
    page,
  }) => {
    for (const prefix of ["", "/fr"]) {
      const redirect = await page.request.get(
        `${prefix}/native?platform=web&ref=e2e`,
        { maxRedirects: 0 },
      );
      expect(redirect.status()).toBe(308);
      expect(redirect.headers().location).toBe(
        `${prefix}/components/native?ref=e2e`,
      );
    }

    await page.goto("/native?platform=web&ref=e2e");
    await expect(page).toHaveURL("/components/native?ref=e2e");
    await expect(
      page
        .getByRole("navigation", { name: "Filter by implementation" })
        .getByRole("link", { name: "Native", exact: true }),
    ).toHaveAttribute("aria-current", "page");

    const sidebar = page.getByRole("complementary");
    await expect(sidebar.getByText("Renderers", { exact: true })).toHaveCount(0);
    await expect(
      sidebar.getByRole("link", { name: "Native", exact: true }),
    ).toHaveCount(0);
  });

  test("filters the component list without changing its preview layout", async ({
    page,
  }) => {
    await page.goto("/components?platform=native&ref=e2e");

    const main = page.locator("main");
    await expect(
      main.getByRole("link", { name: "Native", exact: true }),
    ).toHaveAttribute("aria-current", "page");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      /\/components\/native$/,
    );
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      /React Native components in @vllnt\/ui-native/,
    );
    const structuredData = (
      await page.locator('script[type="application/ld+json"]').allTextContents()
    ).flatMap(flattenStructuredData);
    expect(
      structuredData.find((entry) => entry["@type"] === "CollectionPage")?.url,
    ).toMatch(/\/components\/native$/);
    expect(
      (
        structuredData.find((entry) => entry["@type"] === "BreadcrumbList") as
          | { itemListElement?: { item: string }[] }
          | undefined
      )?.itemListElement?.at(-1)?.item,
    ).toMatch(/\/components$/);
    const nativeFirstSection = await main.locator("section").first().boundingBox();

    for (const component of catalogNativeComponents) {
      await expect(
        main.locator(`a[href="/components/${component}?platform=native"]`),
      ).toHaveCount(1);
    }
    await expect(
      main.locator('a[href*="/components/mdx-content"]'),
    ).toHaveCount(0);
    await expect(main.getByText("Web preview", { exact: true })).toHaveCount(0);

    const previewRoots = main.locator("article > div");
    const isolatedPreviews = main.locator("article [inert]");
    expect(await main.locator("article iframe").count()).toBeLessThan(
      catalogNativeComponents.length,
    );
    await expect(previewRoots.first()).toHaveClass(/\[contain:strict\]/);
    await expect(isolatedPreviews).toHaveCount(catalogNativeComponents.length);
    const firstPreviewFrame = isolatedPreviews.first().locator("iframe");
    await expect(firstPreviewFrame).toHaveAttribute(
      "sandbox",
      /^allow-scripts(?: allow-same-origin)?$/,
    );
    const [catalogUrl, previewSource, sandbox] = await Promise.all([
      page.url(),
      firstPreviewFrame.getAttribute("src"),
      firstPreviewFrame.getAttribute("sandbox"),
    ]);
    const preview = new URL(previewSource ?? "", catalogUrl);
    const catalogOrigin = new URL(catalogUrl).origin;
    // Real isolation for production previews: #987.
    if (process.env.PLAYWRIGHT_BASE_URL) {
      // A production build embeds the site's own /embed page with the #695
      // sandbox (as thumbnail-embeds.spec.ts asserts): the edge's CORP header
      // blocks assets for an opaque frame. See component-thumbnail.tsx.
      expect(preview.origin).toBe(catalogOrigin);
      expect(preview.pathname).toMatch(/^\/embed\//);
      expect(sandbox).toBe("allow-scripts allow-same-origin");
    } else if (sandbox?.includes("allow-same-origin")) {
      // The dev server loads it from the alternate loopback host instead.
      expect(preview.origin).not.toBe(catalogOrigin);
    }
    await expect(firstPreviewFrame.contentFrame().locator("body")).not.toBeEmpty();

    await followLink(
      page,
      main.getByRole("link", { name: "Web", exact: true }),
      "/components?platform=web",
    );
    const webFirstSection = await main.locator("section").first().boundingBox();
    expect(webFirstSection?.y).toBeCloseTo(nativeFirstSection?.y ?? 0, 2);
  });

  test("carries only the native platform through page links and navigation", async ({
    page,
  }) => {
    await stubPreviews(page);
    for (const path of [
      "/components/button?platform=native",
      "/components?platform=native",
      "/fr/components?platform=native",
    ]) {
      await page.request.get(path);
    }
    await page.goto("/components?platform=native&ref=e2e");

    const firstComponentLink = page
      .locator("main")
      .getByRole("link", { name: "View component" })
      .first();
    const firstComponentHref = await firstComponentLink.getAttribute("href");
    expect(firstComponentHref).toMatch(/^\/components\/[^?]+\?platform=native$/);
    await page.goto(`${firstComponentHref}&ref=e2e`);
    await expect(page).toHaveURL(/\/components\/.+\?platform=native&ref=e2e$/);

    // `ref` stays on the page that received it; shell links carry the platform only.
    const sidebar = page.getByRole("complementary");
    const sidebarButton = sidebar.getByRole("link", {
      name: "Button",
      exact: true,
    });
    await expect(sidebarButton).toHaveAttribute(
      "href",
      "/components/button?platform=native",
    );
    await followLink(page, sidebarButton, "/components/button?platform=native");

    const headerComponents = page
      .getByRole("link", { name: "Components", exact: true })
      .first();
    await expect(headerComponents).toHaveAttribute(
      "href",
      "/components?platform=native",
    );
    await followLink(page, headerComponents, "/components?platform=native");

    // The bar's language link is named "FR, read this page in French".
    const frenchLink = page.getByRole("link", { name: /^FR, / });
    await expect(frenchLink).toHaveAttribute(
      "href",
      "/fr/components?platform=native",
    );
    await followLink(page, frenchLink, "/fr/components?platform=native");
  });

  test("switches renderer setup on one installation route", async ({ page }) => {
    await page.goto("/docs/installation?platform=native&ref=e2e");
    await expect(page).toHaveURL(
      "/docs/installation?platform=native&ref=e2e",
    );
    await expect(
      page.getByRole("heading", { name: "Current availability" }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("complementary")
        .locator('a[href*="/components?platform=native"]')
        .first(),
    ).toBeVisible();

    await followLink(
      page,
      page
        .getByRole("navigation", { name: "Filter by implementation" })
        .getByRole("link", { name: "Web", exact: true }),
      "/docs/installation?platform=web",
    );
    await expect(
      page.getByRole("heading", { name: "Web prerequisites" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Current availability" }),
    ).toHaveCount(0);
  });

  test("redirects the retired Native guide to unified installation", async ({
    request,
  }) => {
    const response = await request.get("/docs/native?ref=e2e", {
      maxRedirects: 0,
    });

    expect(response.status()).toBe(308);
    expect(response.headers().location).toBe(
      "/docs/installation?ref=e2e&platform=native",
    );
  });

  test("keeps the web install action as the default", async ({ page }) => {
    await page.goto("/components/button");

    const main = page.locator("main");
    await expect(
      main.getByRole("button", { name: "Copy install command" }),
    ).toBeVisible();
    await expect(main.getByRole("button", { name: "Add to v0.dev" })).toBeVisible();
    await expect(
      main.getByRole("navigation", { name: "Filter by implementation" }),
    ).toHaveCount(0);
  });

  test("compares platforms and exposes paired source without changing preview", async ({
    page,
  }) => {
    await page.goto("/components/button?platform=native");

    const main = page.locator("main");
    await expect(
      main.getByRole("heading", { name: "Native capability" }),
    ).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      /\/components\/button$/,
    );

    const comparison = main.locator("#platform-comparison");
    await expect(
      comparison.getByRole("heading", { name: "Platform comparison" }),
    ).toBeVisible();
    await expect(
      comparison.getByRole("row", {
        name: /Web.*@vllnt\/ui.*Browser rendering, DOM events, and ARIA semantics/,
      }),
    ).toBeVisible();
    await expect(
      comparison.getByRole("row", {
        name: /Native.*@vllnt\/ui-native, react-native.*Portable semantic options and native interaction/,
      }),
    ).toBeVisible();

    await expect(main.locator("#preview")).toHaveCount(1);
    await expect(main.locator("iframe")).toHaveCount(1);
    await expect(main.locator('iframe[title="button preview"]')).toHaveAttribute(
      "sandbox",
      "allow-scripts allow-same-origin",
    );
    await main.getByRole("tab", { name: "Code", exact: true }).click();
    const source = main.locator("#preview");
    const reactTab = source.getByRole("tab", { name: "React", exact: true });
    const nativeTab = source.getByRole("tab", { name: "React Native" });
    await expect(nativeTab).toHaveAttribute("aria-selected", "true");
    await nativeTab.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(reactTab).toBeFocused();
    await expect(reactTab).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowRight");
    await expect(nativeTab).toBeFocused();
    await expect(nativeTab).toHaveAttribute("aria-selected", "true");
    await expect(source).toContainText("Pressable");
    await main.getByRole("link", { name: "View source above" }).click();
    await expect(page).toHaveURL(/#code$/);
    await main.getByRole("tab", { name: "Preview", exact: true }).click();
    await expect(page).toHaveURL(/#preview$/);
    await main.getByRole("link", { name: "View source above" }).click();
    await expect(main.getByRole("tab", { name: "Code", exact: true })).toHaveAttribute(
      "aria-selected", "true",
    );

    await expect(
      main.getByRole("button", { name: "Copy Web install command" }),
    ).toBeVisible();
    await expect(main.getByRole("button", { name: "Add to v0.dev" })).toBeVisible();
    await expect(main.getByRole("tab", { name: "Preview" })).toBeVisible();
    await expect(main.getByText("Storybook", { exact: true })).toBeVisible();
    await expect(
      main.getByRole("link", { name: "View in Storybook" }),
    ).toBeVisible();
  });

  test("localizes platform comparison and the retired route redirect", async ({
    page,
  }) => {
    await page.goto("/fr/components/button?platform=native");

    const main = page.locator("main");
    await expect(
      main.getByRole("heading", { name: "Comparaison des plateformes" }),
    ).toBeVisible();
    await main.getByRole("tab", { name: "Code", exact: true }).click();
    await expect(
      main.locator("#preview").getByRole("tab", { name: "React Native" }),
    ).toBeVisible();

    await page.goto("/fr/native?ref=e2e");
    await expect(page).toHaveURL("/fr/components/native?ref=e2e");
  });

  test("shows a simple unavailable Native row for Web-only components", async ({
    page,
  }) => {
    await page.goto("/components/mdx-content?platform=native");

    const main = page.locator("main");
    await expect(
      main.locator("#platform-comparison").getByRole("row", {
        name: /Native.*Not available/,
      }),
    ).toBeVisible();
    await main.getByRole("tab", { name: "Code", exact: true }).click();
    await expect(
      main.locator("#preview").getByRole("tab", {
        name: "React",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      main.locator("#preview").getByRole("tab", { name: "React Native" }),
    ).toHaveCount(0);
    await expect(
      main.getByRole("button", { name: "Copy Web install command" }),
    ).toBeVisible();
    await expect(main.getByRole("tab", { name: "Preview" })).toBeVisible();
  });

  test("keeps source navigation valid when a component has no preview", async ({
    page,
  }) => {
    await page.goto("/components/area-chart");

    const main = page.locator("main");
    await expect(main.locator("#preview")).toHaveCount(0);
    await expect(main.locator("#code")).toHaveCount(1);
    await expect(
      main.locator("#code").getByRole("tab", { name: "React", exact: true }),
    ).toBeVisible();
    await main.getByRole("link", { name: "View source above" }).click();
    await expect(page).toHaveURL(/\/components\/area-chart#code$/);
  });

  test("uses an inline desktop sidebar and bounded tablet drawer", async ({
    page,
  }) => {
    await page.setViewportSize({ height: 800, width: 1280 });
    await page.goto("/components?platform=native");

    const sidebar = page.getByRole("complementary");
    await expect(sidebar).toBeVisible();
    expect((await sidebar.boundingBox())?.width).toBeCloseTo(256, 2);
    await expect(page.getByTestId("sidebar-overlay")).toHaveCount(0);

    await page.setViewportSize({ height: 800, width: 768 });
    const trigger = page.getByRole("button", { name: "Open navigation" });
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await trigger.click();

    await expect(sidebar).toBeVisible();
    expect((await sidebar.boundingBox())?.width).toBeCloseTo(320, 2);
    await expect(sidebar).not.toHaveAttribute("inert");
    await expect(page.getByTestId("sidebar-overlay")).toBeVisible();

    const drawerLinks = sidebar.getByRole("link");
    await drawerLinks.last().focus();
    await page.keyboard.press("Tab");
    await expect(drawerLinks.first()).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(sidebar).toHaveAttribute("inert", "");
    await expect(trigger).toBeFocused();
  });

  test("keeps the capability filter within a 320px viewport", async ({ page }) => {
    await page.setViewportSize({ height: 720, width: 320 });
    await page.goto("/components?platform=native");

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await expect(
      page.getByRole("navigation", { name: "Filter by implementation" }),
    ).toBeVisible();

    await page.goto("/components/button?platform=native");
    const detailOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(detailOverflow).toBeLessThanOrEqual(0);
    await expect(page.locator("#platform-comparison")).toBeVisible();
  });
});
