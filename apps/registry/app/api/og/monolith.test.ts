import { createElement } from "react";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { ImageResponse } from "next/og";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { getCategoryLabel } from "@/lib/component-categories";
import { cardText } from "@/lib/og-fit";
import { CARD_GLYPH_RANGES } from "@/lib/og-glyphs";
import { getOgSketchKind, OG_SKETCH_KINDS } from "@/lib/og-sketch-kind";
import { findComponent } from "@/lib/registry";

import { loadCardFonts } from "./fonts";
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  cardTitle,
  FALLBACK_TITLE,
  MonolithCard,
  type MonolithCardProps,
} from "./monolith";

/**
 * Renders real cards with the real fonts. `fetch` fails and records its URL:
 * a glyph missing from the font files makes the renderer download a fallback
 * font, and the test then sees that request. The renderer's own wasm loader
 * tries `fetch` on an inline `data:` URL first, then decodes it itself.
 * Set `OG_OUT` to a folder to keep the PNGs for a look.
 */

const fetched: string[] = [];

const CASES = {
  "chart-like": {
    description: "Area, bar and line charts with tooltips, legends and axes.",
    eyebrow: "COMPONENT",
    facts: ["v0.4.0", "Data Display", "Web"],
    host: "ui.vllnt.com",
    kind: "item",
    title: "Chart",
  },
  docs: {
    description:
      "Install the registry, pick a theme and add your first component with the shadcn CLI.",
    eyebrow: "DOCS",
    facts: ["v0.4.0"],
    host: "ui.vllnt.com",
    kind: "section",
    title: "Getting started with VLLNT UI",
  },
  fr: {
    description:
      "Un bouton accessible avec variantes, tailles et état de chargement : l’action principale d’une page.",
    eyebrow: "COMPOSANT",
    facts: ["v0.4.0", "Core", "Web + Native"],
    host: "ui.vllnt.com",
    kind: "item",
    title: "Bouton",
  },
  home: {
    description:
      "Accessible React and React Native components, themes and blocks, installable from one registry.",
    eyebrow: "DESIGN SYSTEM",
    facts: ["v0.4.0"],
    host: "ui.vllnt.com",
    kind: "home",
    title: "The VLLNT UI design system",
  },
  "long-title": {
    description:
      "Lists every keyboard shortcut of the app, grouped by scope, with a search field and platform-aware key labels.",
    eyebrow: "COMPONENT",
    facts: ["v0.4.0", "Overlay", "Web"],
    host: "ui.vllnt.com",
    kind: "item",
    title:
      "Keyboard Shortcuts Help Dialog With Searchable Scoped Command Groups And Platform Key Labels",
  },
  "missing-description": {
    eyebrow: "COMPONENT",
    facts: ["v0.4.0", "Utility", "Web"],
    host: "ui.vllnt.com",
    kind: "item",
    title: "Visually Hidden",
  },
  native: {
    description: "A pressable surface for the app's main action.",
    eyebrow: "COMPONENT",
    facts: ["v0.4.0", "Core", "Web + Native"],
    host: "ui.vllnt.com",
    kind: "item",
    title: "Button",
  },
} satisfies Record<string, MonolithCardProps>;

/** One real component per sketch kind, drawn with its registry text. */
const SKETCH_SLUGS = [
  "status-indicator",
  "segmented-control",
  "subscription-card",
  "candlestick-chart",
  "conversation-thread",
  "alert-dialog",
  "date-range-picker",
  "choropleth-map",
  "navigation-menu",
  "relationship-inspector",
  "typewriter",
  "chronological-timeline",
] as const;

/** Components no rule matches: their cards keep the text and the V. */
const FALLBACK_SLUGS = ["accordion", "keyboard-shortcuts-help"] as const;

function componentCase(slug: string): MonolithCardProps {
  const component = findComponent(slug);
  if (!component) throw new Error(`${slug} is not in the registry`);
  return {
    description: component.description,
    eyebrow: "COMPONENT",
    facts: component.category
      ? ["v0.4.0", getCategoryLabel(component.category), "Web"]
      : ["v0.4.0", "Web"],
    host: "ui.vllnt.com",
    kind: "item",
    sketch: getOgSketchKind({
      category: component.category,
      name: component.name,
    }),
    title: component.title,
  };
}

const COMPONENT_CASES = Object.fromEntries(
  [...SKETCH_SLUGS, ...FALLBACK_SLUGS].map((slug) => [
    slug,
    componentCase(slug),
  ]),
);

const PNG_SIGNATURE = "89504e470d0a1a0a";
const MAX_BYTES = 1024 * 1024;
const MAX_MS = 2000;

/** Every character of {@link CARD_GLYPH_RANGES}, spaces left out. */
const ALLOWED = CARD_GLYPH_RANGES.flatMap(([first, last]) =>
  Array.from({ length: last - first + 1 }, (_, index) =>
    String.fromCodePoint(first + index),
  ),
)
  .filter((character) => !/\s/u.test(character))
  .join("");

/**
 * Characters the old allow-list let through that the font files lack: Latin
 * Extended-B, the soft hyphen, general punctuation and a CJK ideograph.
 */
const MISSING = "\u0180\u024F\u00AD\u2025\u2047\u2060\u56F3";

/** Remote requests the renderer made: inline `data:` URLs left out. */
function remoteFetches(): string[] {
  return fetched.filter((url) => !url.startsWith("data:"));
}

async function render(
  element: ReturnType<typeof createElement>,
): Promise<Buffer> {
  const response = new ImageResponse(element, {
    fonts: await loadCardFonts(),
    height: CARD_HEIGHT,
    width: CARD_WIDTH,
  });
  return Buffer.from(await response.arrayBuffer());
}

function pngSize(png: Buffer): { height: number; width: number } {
  return { height: png.readUInt32BE(20), width: png.readUInt32BE(16) };
}

describe("MonolithCard", () => {
  beforeAll(async () => {
    vi.stubGlobal("fetch", (input: RequestInfo | URL) => {
      fetched.push(String(input instanceof Request ? input.url : input));
      return Promise.reject(
        new Error("The card must not fetch while it renders"),
      );
    });
    const response = new ImageResponse(
      createElement(MonolithCard, CASES.native),
      { fonts: await loadCardFonts(), height: CARD_HEIGHT, width: CARD_WIDTH },
    );
    await response.arrayBuffer();
  });

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it("covers every sketch kind once, and keeps the V for the fallbacks", () => {
    expect(
      SKETCH_SLUGS.map((slug) => COMPONENT_CASES[slug]?.sketch).toSorted(),
    ).toEqual([...OG_SKETCH_KINDS].toSorted());
    expect(FALLBACK_SLUGS.map((slug) => COMPONENT_CASES[slug]?.sketch)).toEqual(
      [undefined, undefined],
    );
  });

  it.each(Object.entries({ ...CASES, ...COMPONENT_CASES }))(
    "renders the %s card as a 1200×630 PNG under 1 MB in under 2 s",
    async (name, props) => {
      const started = performance.now();
      const response = new ImageResponse(createElement(MonolithCard, props), {
        fonts: await loadCardFonts(),
        height: CARD_HEIGHT,
        width: CARD_WIDTH,
      });
      const png = Buffer.from(await response.arrayBuffer());
      const elapsed = performance.now() - started;

      expect(png.subarray(0, 8).toString("hex")).toBe(PNG_SIGNATURE);
      expect(pngSize(png)).toEqual({ height: 630, width: 1200 });
      expect(png.byteLength).toBeLessThan(MAX_BYTES);
      expect(elapsed).toBeLessThan(MAX_MS);
      expect(remoteFetches()).toEqual([]);

      const out = process.env.OG_OUT;
      if (out) {
        await mkdir(out, { recursive: true });
        await writeFile(path.join(out, `${name}.png`), png);
      }
    },
  );

  it("draws every allowed character from the card fonts, weights 400 and 500", async () => {
    expect(cardText(ALLOWED)).toBe(ALLOWED.normalize("NFC"));
    const block = (fontWeight: 400 | 500): ReturnType<typeof createElement> =>
      createElement(
        "div",
        {
          style: {
            display: "flex",
            fontSize: 12,
            fontWeight,
            wordBreak: "break-all",
          },
        },
        ALLOWED,
      );
    await render(
      createElement(
        "div",
        {
          style: {
            display: "flex",
            flexDirection: "column",
            fontFamily: "JetBrains Mono",
            height: "100%",
            width: "100%",
          },
        },
        block(400),
        block(500),
      ),
    );

    expect(remoteFetches()).toEqual([]);
  });

  it("drops characters the fonts lack, so a crafted title fetches nothing", async () => {
    expect(cardText(`Button ${MISSING}`)).toBe("Button");
    await render(
      createElement(MonolithCard, {
        ...CASES.native,
        description: MISSING,
        title: `${MISSING} Button ${MISSING}`,
      }),
    );

    expect(remoteFetches()).toEqual([]);
  });

  it.each([
    ["emoji", "📈🚀"],
    ["CJK", "図表コンポーネント"],
    ["empty", " \u200D "],
  ])("prints the fallback title for an %s title", async (_, title) => {
    expect(cardTitle(title)).toBe(FALLBACK_TITLE);
    await render(createElement(MonolithCard, { ...CASES.native, title }));

    expect(remoteFetches()).toEqual([]);
  });
});
