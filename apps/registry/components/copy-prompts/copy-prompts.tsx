import { CopyButton } from "@vllnt/ui";
import { getTranslations } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { buildCopyPrompts, type CopyPromptPage } from "@/lib/copy-prompts";

type CopyPromptsProps = {
  readonly locale: Locale;
  readonly page: CopyPromptPage;
};

/**
 * A small box of prompts a reader copies into their own coding agent: one
 * that explains the page and one that maps it onto the reader's project
 * without editing it. The box renders on the server, and the copy buttons
 * are the client part.
 *
 * @param locale - locale of the page and of the prompts
 * @param page - the page that shows the box
 */
export async function CopyPrompts({ locale, page }: CopyPromptsProps) {
  const t = await getTranslations({ locale, namespace: "shared.copyPrompts" });
  const prompts = buildCopyPrompts(page, locale, t);

  return (
    <section
      aria-labelledby="copy-prompts-title"
      className="mt-12 rounded-md border border-border bg-card p-4 text-card-foreground sm:p-6"
      data-testid="copy-prompts"
    >
      <h2 className="text-lg font-semibold" id="copy-prompts-title">
        {t("title")}
      </h2>
      <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
        {t("description")}
      </p>
      <ul className="mt-4 divide-y divide-border">
        {prompts.map((prompt) => {
          const titleId = `copy-prompt-${prompt.id}`;

          return (
            <li
              className="flex flex-col gap-3 py-4 last:pb-0 sm:flex-row sm:items-start sm:justify-between"
              data-prompt={prompt.id}
              key={prompt.id}
            >
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-medium" id={titleId}>
                  {prompt.title}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {prompt.summary}
                </p>
                <details className="mt-2">
                  <summary className="min-h-6 cursor-pointer text-sm text-muted-foreground hover:text-foreground">
                    {t("showPrompt")}
                  </summary>
                  <p className="mt-2 rounded-md border border-border bg-muted/30 p-3 font-mono text-xs [overflow-wrap:anywhere]">
                    {prompt.text}
                  </p>
                </details>
              </div>
              <CopyButton
                aria-describedby={titleId}
                className="min-h-11 shrink-0 self-start"
                copiedLabel={t("copied")}
                label={t("copy")}
                showTooltip={false}
                value={prompt.text}
                variant="button"
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
