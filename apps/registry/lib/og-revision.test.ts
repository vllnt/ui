import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { locales } from "@/i18n/locales";

import { getCategoryLabel } from "./component-categories";
import { OG_CARD_REVISION } from "./og";
import { componentCategorySchema } from "./registry";

/**
 * Everything that changes how a card URL draws: the template, its fitting
 * and glyph list, the sketches and the kind map, the route that fills it,
 * and the fonts. The card's strings
 * (eyebrow labels, category labels) join the hash below.
 */
const CARD_FILES = [
  "app/api/og/fonts.ts",
  "app/api/og/monolith.tsx",
  "app/api/og/route.ts",
  "app/api/og/sketches.tsx",
  "assets/fonts/jetbrains-mono/JetBrainsMono-Medium.woff",
  "assets/fonts/jetbrains-mono/JetBrainsMono-Regular.woff",
  "assets/fonts/jetbrains-mono/JetBrainsMono-SemiBold.woff",
  "lib/og-fit.ts",
  "lib/og-glyphs.ts",
  "lib/og-sketch-kind.ts",
] as const;

const APP_ROOT = fileURLToPath(new URL("..", import.meta.url));

async function cardStrings(): Promise<string> {
  const eyebrows = await Promise.all(
    locales.map(async (locale) => {
      const messages: unknown = JSON.parse(
        await readFile(path.join(APP_ROOT, `messages/${locale}.json`), "utf8"),
      );
      const shared =
        typeof messages === "object" &&
        messages !== null &&
        "shared" in messages
          ? messages.shared
          : undefined;
      const card =
        typeof shared === "object" && shared !== null && "ogCard" in shared
          ? shared.ogCard
          : undefined;
      return [locale, card];
    }),
  );
  const categories = componentCategorySchema.options.map((category) => [
    category,
    getCategoryLabel(category),
  ]);
  return JSON.stringify({ categories, eyebrows });
}

async function cardHash(): Promise<string> {
  const hash = createHash("sha256");
  const files = await Promise.all(
    CARD_FILES.map((file) => readFile(path.join(APP_ROOT, file))),
  );
  files.forEach((content, index) => {
    hash.update(CARD_FILES[index] ?? "");
    hash.update(content);
  });
  hash.update(await cardStrings());
  return hash.digest("hex").slice(0, 10);
}

describe("OG_CARD_REVISION", () => {
  it("is the hash of the card's template, fonts and strings", async () => {
    const expected = await cardHash();

    expect(
      OG_CARD_REVISION,
      `The share card changed: set OG_CARD_REVISION in lib/og.ts to "${expected}".`,
    ).toBe(expected);
  });
});
