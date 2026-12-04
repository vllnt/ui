import { existsSync } from "node:fs";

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

import componentSlugs from "@/lib/component-slugs.json";
import { markdownTarget } from "@/lib/markdown-negotiation";
import { variantPathname } from "@/lib/platform-variant-rewrite";
import { registry } from "@/lib/registry";
import { canonical } from "@/lib/seo";

import NativeComponentsPage, { generateMetadata } from "./page";

function props(locale: "en" | "fr") {
  return { params: Promise.resolve({ locale }) };
}

describe("/components/native", () => {
  it.each(["en", "fr"] as const)(
    "is self-canonical with en and fr alternates (%s)",
    async (locale) => {
      const metadata = await generateMetadata(props(locale));
      const self = canonical("/components/native", locale);

      expect(metadata.title).toBe("nativeMetaTitle");
      expect(metadata.description).toBe("nativeMetaDescription");
      expect(metadata.alternates?.canonical).toBe(self);
      expect(metadata.openGraph?.url).toBe(self);
      expect(metadata.alternates?.languages).toEqual({
        en: canonical("/components/native", "en"),
        fr: canonical("/components/native", "fr"),
        "x-default": canonical("/components/native", "en"),
      });
    },
  );

  it("lists only native components under its own heading", async () => {
    const html = renderToStaticMarkup(await NativeComponentsPage(props("fr")));

    expect(html).toContain("nativeTitle");
    expect(html).toContain("nativeIntro");
    expect(html).toContain("button");
    expect(html).not.toContain("mdx-content");
    expect(html).toContain(canonical("/components/native", "fr"));
  });
});

describe("the native slug", () => {
  it("is not a component name, so the route never hides a component page", () => {
    expect(registry.items.map((item) => item.name)).not.toContain("native");
    expect(componentSlugs).not.toContain("native");
  });

  it("stays a static route that the [slug] route and its variants cannot shadow", () => {
    const route = new URL("page.tsx", import.meta.url);

    expect(existsSync(route)).toBe(true);
    expect(variantPathname("/components/native", "native")).toBeUndefined();
    expect(variantPathname("/fr/components/native", "web")).toBeUndefined();
    expect(markdownTarget("/components/native")).toEqual({
      kind: "components-native",
    });
  });
});
