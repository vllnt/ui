import { createTranslator } from "next-intl";

import type { Locale } from "@/i18n/locales";
import en from "@/messages/en.json";
import fr from "@/messages/fr.json";

const MESSAGES: Record<Locale, typeof en> = { en, fr };

/**
 * The paths and code the prompt names. They are the same in every locale, so
 * they live here and the messages hold the prose around them.
 */
export const SETUP_PROMPT_VALUES = {
  componentPage: "node_modules/@vllnt/ui/docs/components/<name>.md",
  docsIndex: "node_modules/@vllnt/ui/docs/llms.txt",
  filterExample: "pnpm --filter <app> add @vllnt/ui",
  legacyIndex: "node_modules/@vllnt/ui/llms.txt",
  skillFolder: "node_modules/@vllnt/ui/skills/vllnt-ui/",
  subpathImport: 'import { Button } from "@vllnt/ui/button"',
} as const;

export type SetupPrompt = {
  /** One paragraph that says what the prompt does, for people. */
  readonly description: string;
  /** The section the prompt asks the agent to write in the app's `AGENTS.md`. */
  readonly note: string;
  /** The text the copy button writes to the clipboard. */
  readonly text: string;
  readonly title: string;
};

/**
 * The setup prompt a reader pastes into the coding agent of their own app: it
 * installs `@vllnt/ui` with the project's package manager (and stops on a
 * supply-chain policy), writes a note in the app's `AGENTS.md` that points
 * later sessions at the docs shipped in the package, and installs the agent
 * skill. The Installation page and its markdown twin read it from here, and
 * `/llms.txt` links that twin.
 *
 * @param locale - locale of the prompt
 * @returns The prompt, its `AGENTS.md` note, and its title and description
 * @example
 * setupPrompt("fr").text;
 */
export function setupPrompt(locale: Locale): SetupPrompt {
  const t = createTranslator({
    locale,
    messages: MESSAGES[locale],
    namespace: "shared.setupPrompt",
  });
  const note = t("note", SETUP_PROMPT_VALUES);

  return {
    description: t("description"),
    note,
    text: t("prompt", { ...SETUP_PROMPT_VALUES, note }),
    title: t("title"),
  };
}

/**
 * The setup prompt as markdown: its description, then the prompt in a `text`
 * code block, with no heading, so the page puts its own heading above it.
 *
 * @param locale - locale of the prompt
 * @returns The markdown block
 * @example
 * `## ${setupPrompt("en").title}\n\n${setupPromptMarkdown("en")}`;
 */
export function setupPromptMarkdown(locale: Locale): string {
  const prompt = setupPrompt(locale);

  return `${prompt.description}\n\n\`\`\`text\n${prompt.text}\n\`\`\``;
}
