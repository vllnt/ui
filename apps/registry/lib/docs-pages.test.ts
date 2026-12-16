import { describe, expect, it } from "vitest";

import { routing } from "@/i18n/routing";
import { getPageContent } from "@/lib/content";
import { DOCS_PAGES, getDocsPage, getDocsPath } from "@/lib/docs-pages";

describe("DOCS_PAGES", () => {
  it("does not list Vision, which lives at the top level at /vision", () => {
    expect(getDocsPage("vision")).toBeUndefined();
    expect(DOCS_PAGES.map((page) => page.slug)).not.toContain("vision");
  });
});

describe("getDocsPath", () => {
  it("points the changelog at its final URL, not at the redirecting docs path", () => {
    const changelog = getDocsPage("changelog");

    if (!changelog) throw new Error("the changelog docs page is missing");
    expect(getDocsPath(changelog)).toBe("/changelog");
  });

  it("keeps every other docs page under /docs", () => {
    const others = DOCS_PAGES.filter((page) => page.slug !== "changelog");

    expect(others.length).toBeGreaterThan(0);
    expect(others.map((page) => getDocsPath(page))).toEqual(
      others.map((page) => `/docs/${page.slug}`),
    );
  });
});

describe("DOCS_PAGES content", () => {
  const pageLocales = DOCS_PAGES.flatMap((page) =>
    routing.locales.map((locale) => [page.slug, locale] as const),
  );

  it.each(pageLocales)(
    "has its own %s page in %s, not the English fallback",
    async (slug, locale) => {
      const page = await getPageContent(`docs/${slug}`, locale);

      expect(page.locale).toBe(locale);
      expect(page.frontmatter.title).not.toBe("");
    },
  );

  it.each(pageLocales)(
    "keeps %s in %s on the Markdown path, where tables render",
    async (slug, locale) => {
      const { content } = await getPageContent(`docs/${slug}`, locale);
      // MDXContent sends a page with a capitalised tag outside a code fence to
      // MDX, which has no tables. An inline `<Canvas>` counts: write `Canvas`.
      const outsideFences = content.replaceAll(/```[\S\s]*?```/g, "");

      expect(outsideFences).not.toMatch(/<[A-Z][A-Za-z]*/);
    },
  );
});
