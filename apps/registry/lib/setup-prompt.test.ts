import { describe, expect, it } from "vitest";

import { locales } from "@/i18n/locales";
import { buildLlmsTxt } from "@/lib/llms";
import { getMarkdownPage } from "@/lib/markdown-pages";
import { setupPrompt, setupPromptMarkdown } from "@/lib/setup-prompt";

/**
 * The exact `AGENTS.md` note of each locale. Written out here, not built with
 * the module, so a changed path or a dropped line fails the test.
 */
const NOTES = {
  en: [
    "## @vllnt/ui",
    "",
    "- Before you use a @vllnt/ui component, read `node_modules/@vllnt/ui/docs/llms.txt` (0.4.0 has no docs/llms.txt: read `node_modules/@vllnt/ui/llms.txt`), then the component's page, `node_modules/@vllnt/ui/docs/components/<name>.md`. They document the installed version.",
    '- Import each component from its subpath, for example `import { Button } from "@vllnt/ui/button"`. If you import from the root `@vllnt/ui` in a Next.js app built with webpack, add `experimental: { optimizePackageImports: ["@vllnt/ui"] }` to next.config.',
  ].join("\n"),
  fr: [
    "## @vllnt/ui",
    "",
    "- Avant d'utiliser un composant @vllnt/ui, lis `node_modules/@vllnt/ui/docs/llms.txt` (la 0.4.0 n'a pas de docs/llms.txt : lis `node_modules/@vllnt/ui/llms.txt`), puis la page du composant, `node_modules/@vllnt/ui/docs/components/<name>.md`. Elles documentent la version installee.",
    '- Importe chaque composant depuis son sous-chemin, par exemple `import { Button } from "@vllnt/ui/button"`. Si tu importes depuis la racine `@vllnt/ui` dans une app Next.js compilee avec webpack, ajoute `experimental: { optimizePackageImports: ["@vllnt/ui"] }` a next.config.',
  ].join("\n"),
} as const;

/** Each instruction the prompt must give, per locale. */
const INSTRUCTIONS = {
  en: [
    "Find the package manager from the lockfile",
    "pnpm-lock.yaml: pnpm",
    "package-lock.json: npm",
    "yarn.lock: yarn",
    "bun.lock or bun.lockb: bun",
    "If a supply-chain policy blocks the install",
    "stop and ask me what to do",
    "Never change, loosen or bypass that policy.",
    "create the file if it does not exist",
    "If AGENTS.md or CLAUDE.md only points to the other file",
    "If a `## @vllnt/ui` section already exists, replace it.",
    "copy the folder `node_modules/@vllnt/ui/skills/vllnt-ui/` there as vllnt-ui/",
    "If you cannot load skills, skip this step",
  ],
  fr: [
    "Trouve le gestionnaire de paquets a partir du lockfile",
    "pnpm-lock.yaml : pnpm",
    "package-lock.json : npm",
    "yarn.lock : yarn",
    "bun.lock ou bun.lockb : bun",
    "Si une politique de chaine d'approvisionnement bloque l'installation",
    "arrete-toi et demande-moi quoi faire",
    "Ne modifie, n'assouplis et ne contourne jamais cette politique.",
    "cree le fichier s'il n'existe pas",
    "Si AGENTS.md ou CLAUDE.md ne fait que renvoyer vers l'autre fichier",
    "Si une section `## @vllnt/ui` existe deja, remplace-la.",
    "copies-y le dossier `node_modules/@vllnt/ui/skills/vllnt-ui/` sous le nom vllnt-ui/",
    "Si tu ne peux pas charger de skills, saute cette etape",
  ],
} as const;

describe("setupPrompt", () => {
  it.each(locales)("gives the exact AGENTS.md note in %s", (locale) => {
    expect(setupPrompt(locale).note).toBe(NOTES[locale]);
  });

  it.each(locales)(
    "puts the note in the prompt, between steps 2 and 3, in %s",
    (locale) => {
      const { text } = setupPrompt(locale);
      const note = text.indexOf(`\n\n${NOTES[locale]}\n\n3. `);

      expect(note).toBeGreaterThan(text.indexOf("\n\n2. "));
      expect(text.indexOf("\n\n1. ")).toBeGreaterThan(0);
      expect(text.split(NOTES[locale])).toHaveLength(2);
    },
  );

  it.each(locales)("gives every instruction in %s", (locale) => {
    const { text } = setupPrompt(locale);

    expect(
      INSTRUCTIONS[locale].filter((instruction) => !text.includes(instruction)),
    ).toEqual([]);
  });

  it("is a different text in each locale, with no unfilled placeholder", () => {
    const texts = locales.map((locale) => setupPrompt(locale).text);

    expect(new Set(texts).size).toBe(locales.length);
    expect(texts.filter((text) => /\{[a-zA-Z]+\}|```/u.test(text))).toEqual([]);
  });
});

describe("setupPrompt surfaces", () => {
  it("is in llms.txt once, in English, before the first section", async () => {
    const llms = await buildLlmsTxt([]);
    const { text } = setupPrompt("en");

    expect(llms).toContain(`\`\`\`text\n${text}\n\`\`\``);
    expect(llms.split(text)).toHaveLength(2);
    expect(llms.indexOf(text)).toBeLessThan(llms.indexOf("\n## Docs"));
    expect(llms).not.toContain(setupPrompt("fr").text);
  });

  it.each(locales)(
    "is in the installation page's %s markdown twin",
    async (locale) => {
      const twin = await getMarkdownPage("/docs/installation", locale);
      const prompt = setupPrompt(locale);

      expect(twin).toContain(
        `## ${prompt.title}\n\n${setupPromptMarkdown(locale)}`,
      );
      expect(twin?.split(prompt.text)).toHaveLength(2);
    },
  );

  it("is not in other docs twins", async () => {
    const twin = await getMarkdownPage("/docs/cli", "en");

    expect(twin).not.toContain(setupPrompt("en").text);
  });
});
