import { createElement } from "react";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { ImageResponse } from "next/og";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { loadCardFonts } from "./fonts";
import {
  CARD_HEIGHT,
  CARD_WIDTH,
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

const CASES: Record<string, MonolithCardProps> = {
  "chart-like": {
    description: "Area, bar and line charts with tooltips, legends and axes.",
    eyebrow: "COMPONENT",
    facts: ["v0.4.0", "Data Display", "Web"],
    host: "ui.vllnt.com",
    title: "Chart",
  },
  fr: {
    description:
      "Un bouton accessible avec variantes, tailles et état de chargement : l’action principale d’une page.",
    eyebrow: "COMPOSANT",
    facts: ["v0.4.0", "Core", "Web + Native"],
    host: "ui.vllnt.com",
    title: "Bouton",
  },
  "long-title": {
    description:
      "Lists every keyboard shortcut of the app, grouped by scope, with a search field and platform-aware key labels.",
    eyebrow: "COMPONENT",
    facts: ["v0.4.0", "Overlay", "Web"],
    host: "ui.vllnt.com",
    title:
      "Keyboard Shortcuts Help Dialog With Searchable Scoped Command Groups And Platform Key Labels",
  },
  "missing-description": {
    eyebrow: "COMPONENT",
    facts: ["v0.4.0", "Utility", "Web"],
    host: "ui.vllnt.com",
    title: "Visually Hidden",
  },
  native: {
    description: "A pressable surface for the app's main action.",
    eyebrow: "COMPONENT",
    facts: ["v0.4.0", "Core", "Web + Native"],
    host: "ui.vllnt.com",
    title: "Button",
  },
};

const PNG_SIGNATURE = "89504e470d0a1a0a";
const MAX_BYTES = 1024 * 1024;
const MAX_MS = 2000;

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
    // Warm up: the first render compiles the renderer's wasm.
    const response = new ImageResponse(
      createElement(MonolithCard, CASES.native),
      { fonts: await loadCardFonts(), height: CARD_HEIGHT, width: CARD_WIDTH },
    );
    await response.arrayBuffer();
  });

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it.each(Object.entries(CASES))(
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
      expect(fetched.filter((url) => !url.startsWith("data:"))).toEqual([]);

      const out = process.env.OG_OUT;
      if (out) {
        await mkdir(out, { recursive: true });
        await writeFile(path.join(out, `${name}.png`), png);
      }
    },
  );
});
