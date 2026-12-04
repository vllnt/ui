import { createElement } from "react";

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  empty: () => false,
  translate: (key: string) => key,
}));

vi.mock("next-intl/server", () => ({
  getTranslations: () => Promise.resolve(mocks.translate),
  setRequestLocale: mocks.empty,
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("not found");
  },
}));
vi.mock("next/script", () => ({
  default: (props: Record<string, unknown>) => createElement("script", props),
}));
vi.mock("@vllnt/ui", () =>
  Object.fromEntries([
    ["Breadcrumb", mocks.empty],
    ["MDXContent", mocks.empty],
  ]),
);
vi.mock("@/i18n/routing", () => ({
  routing: { defaultLocale: "en", locales: ["en", "fr"] },
}));
vi.mock("@/components/copy-prompts", () =>
  Object.fromEntries([["CopyPrompts", mocks.empty]]),
);
vi.mock("@/components/platform-selector", () =>
  Object.fromEntries([["PlatformSelector", mocks.empty]]),
);
vi.mock("@/components/platform-sidebar", () =>
  Object.fromEntries([["PlatformSidebar", mocks.empty]]),
);
vi.mock("@/lib/content", () => ({
  getPageContent: (slug: string) =>
    Promise.resolve({
      content: "Body",
      frontmatter: { description: "Setup", title: `Title of ${slug}` },
    }),
}));
vi.mock("@/lib/sidebar-sections", () => ({
  getSidebarSections: () => Promise.resolve([]),
}));

import { canonical } from "@/lib/seo";

import DocsSlugPage, { generateMetadata } from "./page";

function installation(locale: "en" | "fr", platform?: string) {
  return {
    params: Promise.resolve({ locale, platform, slug: "installation" }),
  };
}

describe("docs installation platform query", () => {
  it("keeps the native content and its own title on the platform variant", async () => {
    const metadata = await generateMetadata(installation("en", "native"));
    expect(metadata.title).toBe("Title of docs/native");
  });

  it.each(["en", "fr"] as const)(
    "points the platform variant at the clean installation path (%s)",
    async (locale) => {
      const props = installation(locale, "native");
      const html = renderToStaticMarkup(await DocsSlugPage(props));
      const metadata = await generateMetadata(props);
      const clean = canonical("/docs/installation", locale);

      expect(metadata.alternates?.canonical).toBe(clean);
      expect(metadata.openGraph?.url).toBe(clean);
      const languages = metadata.alternates?.languages;
      expect(languages?.en).toBe(canonical("/docs/installation", "en"));
      expect(languages?.fr).toBe(canonical("/docs/installation", "fr"));
      expect(languages?.["x-default"]).toBe(
        canonical("/docs/installation", "en"),
      );
      expect(html).toContain(clean);
      expect(html).not.toContain("platform=native");
    },
  );

  it("keeps the web installation page on the clean path", async () => {
    const metadata = await generateMetadata(installation("en"));
    expect(metadata.alternates?.canonical).toBe(
      canonical("/docs/installation", "en"),
    );
    expect(metadata.title).toBe("Title of docs/installation");
  });
});
