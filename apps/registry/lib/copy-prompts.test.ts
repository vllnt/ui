import { createTranslator, type Messages } from "next-intl";
import { describe, expect, it } from "vitest";

import { type Locale, locales } from "@/i18n/locales";
import componentSlugs from "@/lib/component-slugs.json";
import { buildCopyPrompts, type CopyPromptPage } from "@/lib/copy-prompts";
import { DOCS_PAGES } from "@/lib/docs-pages";
import { canonical } from "@/lib/seo";
import { registryItemUrl } from "@/lib/share";
import en from "@/messages/en.json";
import fr from "@/messages/fr.json";

/** Typed as the site's own translator sees the catalogs, so the template's keys type-check. */
const MESSAGES: Record<Locale, Messages> = { en, fr };

function promptsFor(page: CopyPromptPage, locale: Locale) {
  const errors: unknown[] = [];
  const t = createTranslator({
    locale,
    messages: MESSAGES[locale],
    namespace: "shared.copyPrompts",
    onError: (error) => {
      errors.push(error);
    },
  });
  const prompts = buildCopyPrompts(page, locale, t);

  expect(errors).toEqual([]);

  return prompts;
}

const component = componentSlugs[0] ?? "button";
const componentPage: CopyPromptPage = {
  kind: "component",
  name: component,
  title: "Sample",
};
const docsSlug =
  DOCS_PAGES.find((page) => page.slug !== "changelog")?.slug ?? "cli";
const docsPage: CopyPromptPage = {
  kind: "docs",
  pathname: `/docs/${docsSlug}`,
};

describe("buildCopyPrompts", () => {
  it.each(locales)(
    "gives a component page both prompts with its %s URL and registry item",
    (locale) => {
      const [explain, repo] = promptsFor(componentPage, locale);
      const pageUrl = canonical(`/components/${component}`, locale);

      expect(explain?.id).toBe("explain");
      expect(explain?.text).toContain(pageUrl);
      expect(explain?.text).toContain("Accept: text/markdown");
      expect(repo?.id).toBe("repo");
      expect(repo?.text).toContain(pageUrl);
      expect(repo?.text).toContain(registryItemUrl(component));
      expect(repo?.text).toContain("Sample");
    },
  );

  it.each(locales)(
    "gives a docs page its %s URL and no registry item",
    (locale) => {
      const [explain, repo] = promptsFor(docsPage, locale);
      const pageUrl = canonical(`/docs/${docsSlug}`, locale);

      expect(explain?.text).toContain(pageUrl);
      expect(explain?.text).toContain("Accept: text/markdown");
      expect(repo?.text).toContain(pageUrl);
      expect(repo?.text).not.toContain("/r/");
    },
  );

  it("links the locale-prefixed page outside the default locale", () => {
    const [explain] = promptsFor(docsPage, "fr");

    expect(explain?.text).toContain(canonical(`/docs/${docsSlug}`, "fr"));
    expect(explain?.text).toContain("/fr/docs/");
  });

  it("asks for the page itself when the page has no markdown twin", () => {
    const [explain, repo] = promptsFor(
      { kind: "docs", pathname: "/changelog" },
      "en",
    );

    expect(explain?.text).toContain(canonical("/changelog", "en"));
    expect(explain?.text).not.toContain("text/markdown");
    expect(repo?.text).not.toContain("text/markdown");
  });

  it.each(locales)("keeps the In my repo prompt read-only in %s", (locale) => {
    const expected =
      locale === "en" ? "Do not edit any files." : "Ne modifie aucun fichier.";

    const repoTexts = [componentPage, docsPage].map(
      (page) => promptsFor(page, locale)[1]?.text,
    );
    expect(repoTexts).toEqual([
      expect.stringContaining(expected),
      expect.stringContaining(expected),
    ]);
  });

  it("translates the prompts per locale", () => {
    const english = promptsFor(componentPage, "en");
    const french = promptsFor(componentPage, "fr");

    expect(french.map((prompt) => prompt.title)).not.toEqual(
      english.map((prompt) => prompt.title),
    );
    expect(french[0]?.text).not.toBe(english[0]?.text);
  });

  it("uses a different In my repo prompt per page type", () => {
    const [, componentRepo] = promptsFor(componentPage, "en");
    const [, docsRepo] = promptsFor(docsPage, "en");

    expect(componentRepo?.summary).not.toBe(docsRepo?.summary);
    expect(componentRepo?.text).toContain("hand-written UI");
    expect(docsRepo?.text).toContain("where this page applies");
  });
});
