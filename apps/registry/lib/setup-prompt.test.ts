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
    "- Before you use a @vllnt/ui component, read `node_modules/@vllnt/ui/docs/llms.txt`, or `node_modules/@vllnt/ui/llms.txt` if it does not exist, then the component's page, `node_modules/@vllnt/ui/docs/components/<name>.md`. These files document the installed version.",
    '- Import each component from its subpath, for example `import { Button } from "@vllnt/ui/button"`, not from the root `@vllnt/ui`.',
    "- After upgrading @vllnt/ui, recopy the skill folder `node_modules/@vllnt/ui/skills/vllnt-ui/` into the project skills folder, if this repository has one.",
  ].join("\n"),
  fr: [
    "## @vllnt/ui",
    "",
    "- Avant d'utiliser un composant @vllnt/ui, lis `node_modules/@vllnt/ui/docs/llms.txt`, ou `node_modules/@vllnt/ui/llms.txt` s'il n'existe pas, puis la page du composant, `node_modules/@vllnt/ui/docs/components/<name>.md`. Ces fichiers documentent la version installée.",
    '- Importe chaque composant depuis son sous-chemin, par exemple `import { Button } from "@vllnt/ui/button"`, et non depuis la racine `@vllnt/ui`.',
    "- Après une mise à jour de @vllnt/ui, recopie le dossier du skill `node_modules/@vllnt/ui/skills/vllnt-ui/` dans le dossier des skills du projet, si ce dépôt en a un.",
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
    "If this repository holds several apps, ask me which one, then add it there (for example `pnpm --filter <app> add @vllnt/ui`).",
    "If a supply-chain policy blocks the install",
    "stop and ask me what to do",
    "Never change, loosen or bypass that policy.",
    "create it if it does not exist",
    "If AGENTS.md or CLAUDE.md only points to the other file",
    "Add the note at the end of that file and keep everything else in it.",
    "If a `## @vllnt/ui` section already exists and is identical, leave it. If it differs, show me the difference and ask before replacing it.",
    "copy the folder `node_modules/@vllnt/ui/skills/vllnt-ui/` there as vllnt-ui/",
    "If you cannot load skills, skip this step",
  ],
  fr: [
    "Trouve le gestionnaire de paquets à partir du lockfile",
    "pnpm-lock.yaml : pnpm",
    "package-lock.json : npm",
    "yarn.lock : yarn",
    "bun.lock ou bun.lockb : bun",
    "Si ce dépôt contient plusieurs apps, demande-moi laquelle, puis ajoute le paquet dans celle-ci (par exemple `pnpm --filter <app> add @vllnt/ui`).",
    "Si une politique de chaîne d'approvisionnement bloque l'installation",
    "arrête-toi et demande-moi quoi faire",
    "Ne modifie, n'assouplis et ne contourne jamais cette politique.",
    "crée-le s'il n'existe pas",
    "Si AGENTS.md ou CLAUDE.md ne fait que renvoyer vers l'autre fichier",
    "Ajoute la note à la fin de ce fichier et garde tout le reste.",
    "Si une section `## @vllnt/ui` existe déjà et qu'elle est identique, laisse-la. Si elle diffère, montre-moi la différence et demande-moi avant de la remplacer.",
    "copies-y le dossier `node_modules/@vllnt/ui/skills/vllnt-ui/` sous le nom vllnt-ui/",
    "Si tu ne peux pas charger de skills, saute cette étape",
  ],
} as const;

/** The `## ` headings of `/llms.txt`: its link sections, and nothing else. */
const LLMS_SECTION =
  /^## (?:Docs|Articles|Registry API|Components - .+|React Native components - Experimental)$/u;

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

  it.each(locales)(
    "names no release and no next.config option in %s",
    (locale) => {
      const { text } = setupPrompt(locale);

      expect(text).not.toMatch(
        /\b0\.4\.0\b|optimizePackageImports|next\.config/u,
      );
    },
  );

  it("is a different text in each locale, with no unfilled placeholder", () => {
    const texts = locales.map((locale) => setupPrompt(locale).text);

    expect(new Set(texts).size).toBe(locales.length);
    expect(texts.filter((text) => /\{[a-zA-Z]+\}|```/u.test(text))).toEqual([]);
  });
});

describe("setupPrompt surfaces", () => {
  it("leaves the prompt out of llms.txt and links the installation twin", async () => {
    const llms = await buildLlmsTxt([]);

    expect(llms).toContain(
      "Fetch https://ui.vllnt.com/docs/installation with the header `Accept: text/markdown`",
    );
    expect(llms.indexOf("setup prompt")).toBeLessThan(
      llms.indexOf("\n## Docs"),
    );
    expect(
      locales.filter((locale) => llms.includes(setupPrompt(locale).note)),
    ).toEqual([]);
  });

  it("adds no heading to llms.txt besides its link sections", async () => {
    const llms = await buildLlmsTxt([]);
    const headings = llms.split("\n").filter((line) => line.startsWith("## "));

    expect(headings.filter((line) => !LLMS_SECTION.test(line))).toEqual([]);
    expect(headings.length).toBeGreaterThan(2);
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
