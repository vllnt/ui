import { CopyButton } from "@vllnt/ui";
import { getTranslations } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { setupPrompt } from "@/lib/setup-prompt";

type SetupPromptBoxProps = {
  readonly locale: Locale;
};

/**
 * The setup prompt on the Installation page: one prompt a reader pastes into
 * the coding agent of their own app to install `@vllnt/ui`, add the
 * `AGENTS.md` note and install the skill. It renders on the server, and the
 * copy button is the client part.
 *
 * @param locale - locale of the page and of the prompt
 */
export async function SetupPromptBox({ locale }: SetupPromptBoxProps) {
  const t = await getTranslations({ locale, namespace: "shared.copyPrompts" });
  const prompt = setupPrompt(locale);

  return (
    <section
      aria-labelledby="setup-prompt-title"
      className="mb-12 flex flex-col gap-3 rounded-md border border-border bg-card p-4 text-card-foreground sm:flex-row sm:items-start sm:justify-between sm:p-6"
      data-testid="setup-prompt"
    >
      <div className="min-w-0 flex-1">
        <h2 className="text-lg font-semibold" id="setup-prompt-title">
          {prompt.title}
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          {prompt.description}
        </p>
        <details>
          <summary className="min-h-11 cursor-pointer py-3 text-sm text-muted-foreground hover:text-foreground">
            {t("showPrompt")}
          </summary>
          <p className="whitespace-pre-wrap rounded-md border border-border bg-muted/30 p-3 font-mono text-xs [overflow-wrap:anywhere]">
            {prompt.text}
          </p>
        </details>
      </div>
      <CopyButton
        aria-describedby="setup-prompt-title"
        className="min-h-11 shrink-0 self-start"
        copiedLabel={t("copied")}
        label={t("copy")}
        showTooltip={false}
        value={prompt.text}
        variant="button"
      />
    </section>
  );
}
