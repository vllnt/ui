import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  card: ({ slug }: { slug: string }) => slug,
  empty: () => false,
  translate: (key: string) => key,
}));

vi.mock("next-intl/server", () => ({
  getTranslations: () => Promise.resolve(mocks.translate),
  setRequestLocale: mocks.empty,
}));
vi.mock("@/i18n/routing", () => ({
  ...Object.fromEntries([["Link", "a"]]),
  routing: { defaultLocale: "en", locales: ["en", "fr"] },
}));
vi.mock("@/components/component-card", () =>
  Object.fromEntries([["ComponentCard", mocks.card]]),
);
vi.mock("@/components/platform-selector", () =>
  Object.fromEntries([["PlatformSelector", mocks.empty]]),
);
vi.mock("@/components/platform-sidebar", () =>
  Object.fromEntries([["PlatformSidebar", mocks.empty]]),
);
vi.mock("@/lib/content", () => ({
  getPageContent: () =>
    Promise.resolve({
      frontmatter: { description: "Catalog", title: "Components" },
    }),
}));
vi.mock("@/lib/sidebar-sections", () => ({
  familyPath: () => "/families/core",
  getSidebarSections: () => Promise.resolve([]),
  groupedComponents: [
    {
      category: "core",
      items: [
        { name: "button", title: "Button" },
        { name: "mdx-content", title: "MDX content" },
      ],
      label: "Core",
    },
  ],
}));

import { canonical } from "@/lib/seo";

import ComponentsPage, { generateMetadata } from "./page";

function nativeProps(locale: "en" | "fr") {
  return { params: Promise.resolve({ locale, platform: "native" }) };
}

describe("catalog platform query", () => {
  it("keeps the native inventory and its own title on the platform variant", async () => {
    const props = nativeProps("en");
    const html = renderToStaticMarkup(await ComponentsPage(props));
    const metadata = await generateMetadata(props);
    expect(html).toContain("button");
    expect(html).not.toContain("mdx-content");
    expect(metadata.title).toBe("nativeMetaTitle");
    expect(metadata.description).toBe("nativeMetaDescription");
  });

  it.each(["en", "fr"] as const)(
    "points the native variant at the native catalog route (%s)",
    async (locale) => {
      const props = nativeProps(locale);
      const html = renderToStaticMarkup(await ComponentsPage(props));
      const metadata = await generateMetadata(props);
      const nativeRoute = canonical("/components/native", locale);

      expect(metadata.alternates?.canonical).toBe(nativeRoute);
      expect(metadata.alternates?.languages).toBeUndefined();
      expect(html).toContain(nativeRoute);
      expect(html).not.toContain("/components?platform=native");
    },
  );

  it.each(["en", "fr"] as const)(
    "points the web variant at the clean catalog path (%s)",
    async (locale) => {
      const metadata = await generateMetadata({
        params: Promise.resolve({ locale, platform: "web" }),
      });
      const clean = canonical("/components", locale);

      expect(metadata.alternates?.canonical).toBe(clean);
      expect(metadata.openGraph?.url).toBe(clean);
      expect(metadata.alternates?.languages?.fr).toBe(
        canonical("/components", "fr"),
      );
    },
  );

  it("leaves the unfiltered catalog on the clean path", async () => {
    const metadata = await generateMetadata({
      params: Promise.resolve({ locale: "en" as const }),
    });
    expect(metadata.alternates?.canonical).toBe(canonical("/components", "en"));
  });
});
