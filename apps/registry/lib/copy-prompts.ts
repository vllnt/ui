import type { Locale } from "@/i18n/routing";
import { markdownTarget } from "@/lib/markdown-negotiation";
import { canonical } from "@/lib/seo";
import { registryItemUrl } from "@/lib/share";

/**
 * A page that shows the copy-prompt box. A component page names its registry
 * item; a docs page gives its public pathname (`/docs/cli`, `/changelog`).
 */
export type CopyPromptPage =
  | {
      readonly kind: "component";
      readonly name: string;
      readonly title: string;
    }
  | { readonly kind: "docs"; readonly pathname: string };

export type CopyPromptId = "explain" | "repo";

export type CopyPrompt = {
  readonly id: CopyPromptId;
  /** One line that says what the prompt asks for. */
  readonly summary: string;
  /** The text the copy button writes to the clipboard. */
  readonly text: string;
  readonly title: string;
};

/** Translator for the `shared.copyPrompts` messages namespace. */
export type CopyPromptTranslate = (
  key: string,
  values?: Record<string, string>,
) => string;

/** What a page type changes in the prompts: the page URL and the "In my repo" prompt. */
type Template = {
  readonly pathname: string;
  readonly repoPrompt: string;
  readonly repoSummary: string;
  readonly repoValues: Record<string, string>;
};

/** The template of each page type. */
function templateFor(page: CopyPromptPage): Template {
  switch (page.kind) {
    case "component":
      return {
        pathname: `/components/${page.name}`,
        repoPrompt: "repo.componentPrompt",
        repoSummary: "repo.componentSummary",
        repoValues: {
          registryUrl: registryItemUrl(page.name),
          title: page.title,
        },
      };
    case "docs":
      return {
        pathname: page.pathname,
        repoPrompt: "repo.docsPrompt",
        repoSummary: "repo.docsSummary",
        repoValues: {},
      };
  }
}

/**
 * The prompts of the copy-prompt box for one page, in the page's locale. Each
 * prompt points the agent at the page's markdown twin (the page URL fetched
 * with `Accept: text/markdown`), or at the page itself when it has no twin.
 *
 * @param page - the page that shows the box
 * @param locale - locale of the page; the prompt links the page in that locale
 * @param t - translator for the `shared.copyPrompts` namespace
 * @returns The "Explain" and "In my repo" prompts, in that order
 * @example
 * buildCopyPrompts({ kind: "docs", pathname: "/docs/cli" }, "en", t);
 */
export function buildCopyPrompts(
  page: CopyPromptPage,
  locale: Locale,
  t: CopyPromptTranslate,
): readonly CopyPrompt[] {
  const template = templateFor(page);
  const url = canonical(template.pathname, locale);
  const source = markdownTarget(template.pathname)
    ? t("source.markdown", { url })
    : t("source.page", { url });

  return [
    {
      id: "explain",
      summary: t("explain.summary"),
      text: t("explain.prompt", { source }),
      title: t("explain.title"),
    },
    {
      id: "repo",
      summary: t(template.repoSummary),
      text: t(template.repoPrompt, { source, ...template.repoValues }),
      title: t("repo.title"),
    },
  ];
}
