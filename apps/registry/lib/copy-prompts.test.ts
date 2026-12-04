import { createTranslator, type Messages } from "next-intl";
import { describe, expect, it } from "vitest";

import { type Locale, locales } from "@/i18n/locales";
import { buildCopyPrompts, type CopyPromptPage } from "@/lib/copy-prompts";
import en from "@/messages/en.json";
import fr from "@/messages/fr.json";

/** Typed as the site's own translator sees the catalogs, so the template's keys type-check. */
const MESSAGES: Record<Locale, Messages> = { en, fr };

/**
 * Expected URLs are literals, not built with the helpers under test, so a
 * broken URL helper fails here. The tests run without `NEXT_PUBLIC_SITE_URL`,
 * so the site URL is the default host.
 */
const URLS = {
  en: {
    button: "https://ui.vllnt.com/components/button",
    changelog: "https://ui.vllnt.com/changelog",
    cli: "https://ui.vllnt.com/docs/cli",
    installation: "https://ui.vllnt.com/docs/installation",
  },
  fr: {
    button: "https://ui.vllnt.com/fr/components/button",
    changelog: "https://ui.vllnt.com/fr/changelog",
    cli: "https://ui.vllnt.com/fr/docs/cli",
    installation: "https://ui.vllnt.com/fr/docs/installation",
  },
} as const;
const BUTTON_ITEM = "https://ui.vllnt.com/r/button.json";

const READ_ONLY = {
  en: "Read-only task: do not edit, create or delete files, and do not run install or `shadcn add` commands.",
  fr: "Tache en lecture seule : ne modifie, ne cree ni ne supprime aucun fichier et ne lance aucune installation ni commande `shadcn add`.",
} as const;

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
  const [explain, repo] = buildCopyPrompts(page, locale, t);

  expect(errors).toEqual([]);
  expect(explain?.id).toBe("explain");
  expect(repo?.id).toBe("repo");

  return { explain: explain?.text ?? "", repo: repo?.text ?? "" };
}

const button: CopyPromptPage = {
  kind: "component",
  name: "button",
  title: "Button",
};
const cli: CopyPromptPage = { kind: "docs", pathname: "/docs/cli" };

describe("buildCopyPrompts", () => {
  it.each(locales)(
    "points a component page at its %s markdown twin and registry item",
    (locale) => {
      const { explain, repo } = promptsFor(button, locale);

      expect(explain).toContain(`${URLS[locale].button} `);
      expect(explain).toContain("Accept: text/markdown");
      expect(repo).toContain(`${URLS[locale].button} `);
      expect(repo).toContain(`${BUTTON_ITEM}.`);
      expect(repo).toContain("Button");
    },
  );

  it.each(locales)(
    "points a docs page at its %s markdown twin and no registry item",
    (locale) => {
      const { explain, repo } = promptsFor(cli, locale);

      expect(explain).toContain(`${URLS[locale].cli} `);
      expect(explain).toContain("Accept: text/markdown");
      expect(repo).toContain(`${URLS[locale].cli} `);
      expect(repo).not.toContain("/r/");
    },
  );

  it("tells the agent to fetch the page as is when it cannot set the header", () => {
    expect(promptsFor(cli, "en").explain).toContain(
      "If you cannot set the header, fetch the page as is.",
    );
  });

  it("asks for the page itself when the page has no markdown twin", () => {
    const { explain, repo } = promptsFor(
      { kind: "docs", pathname: "/changelog" },
      "en",
    );

    expect(explain).toContain(`Read the page at ${URLS.en.changelog}.`);
    expect(explain).not.toContain("text/markdown");
    expect(repo).not.toContain("text/markdown");
  });

  it.each(locales)(
    "links the native component variant in %s with no web twin or registry item",
    (locale) => {
      const { explain, repo } = promptsFor(
        { ...button, platform: "native" },
        locale,
      );
      const page = `${URLS[locale].button}?platform=native`;

      expect(explain).toContain(`${page}.`);
      expect(explain).not.toContain("text/markdown");
      expect(repo).toContain(`${page}.`);
      expect(repo).not.toContain("/r/");
      expect(repo).not.toContain("text/markdown");
      expect(repo).toContain("@vllnt/ui-native");
    },
  );

  it.each(locales)(
    "links the native installation docs in %s with no web twin",
    (locale) => {
      const { explain, repo } = promptsFor(
        { kind: "docs", pathname: "/docs/installation", platform: "native" },
        locale,
      );
      const page = `${URLS[locale].installation}?platform=native`;

      expect(explain).toContain(`${page}.`);
      expect(explain).not.toContain("text/markdown");
      expect(repo).toContain(`${page}.`);
    },
  );

  it("keeps the web variant on the markdown twin", () => {
    const { explain, repo } = promptsFor({ ...button, platform: "web" }, "en");

    expect(explain).toContain(`${URLS.en.button} `);
    expect(explain).toContain("Accept: text/markdown");
    expect(repo).toContain(`${BUTTON_ITEM}.`);
  });

  it.each(locales)(
    "opens every In my repo prompt with the read-only rule in %s",
    (locale) => {
      const pages: readonly CopyPromptPage[] = [
        button,
        { ...button, platform: "native" },
        cli,
      ];

      expect(
        pages.map((page) =>
          promptsFor(page, locale).repo.startsWith(READ_ONLY[locale]),
        ),
      ).toEqual([true, true, true]);
    },
  );

  it("translates the prompts per locale", () => {
    expect(promptsFor(button, "fr").explain).not.toBe(
      promptsFor(button, "en").explain,
    );
    expect(promptsFor(button, "fr").repo).toContain("Si rien ne convient");
  });

  it("uses a different In my repo prompt per page type", () => {
    expect(promptsFor(button, "en").repo).toContain("hand-written UI");
    expect(promptsFor(cli, "en").repo).toContain("where this page applies");
    expect(promptsFor(cli, "en").repo).toContain("If nothing fits, say so.");
  });
});
