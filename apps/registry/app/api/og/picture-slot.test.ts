import { describe, expect, it } from "vitest";

import metadata from "@/lib/component-metadata.json";
import { getOgSketchKind } from "@/lib/og-sketch-kind";
import { registry } from "@/lib/registry";
import en from "@/messages/en.json";
import fr from "@/messages/fr.json";

import {
  CARD_HEIGHT,
  CARD_WIDTH,
  cardTitle,
  fitCardTitle,
  PICTURE,
  PICTURE_COLUMN_WIDTH,
} from "./monolith";
import { SKETCH_HEIGHT, SKETCH_WIDTH } from "./sketches";

/** The registry and metadata titles of every component. */
function componentTitles(): string[] {
  return [
    ...new Set([
      ...registry.items.map((item) => item.title),
      ...Object.values(metadata).map((entry) => entry.title),
    ]),
  ];
}

/** A native page's card title, "{title} for React and React Native", per locale. */
function nativeTitles(): string[] {
  return registry.items
    .filter((item) => item.native)
    .flatMap((item) =>
      [en, fr].map((messages) =>
        messages.pages.component.nativeMetaTitle.replace("{title}", item.title),
      ),
    );
}

function fitBesideSketch(title: string): ReturnType<typeof fitCardTitle> {
  return fitCardTitle({ kind: "item", sketch: "card", title });
}

describe("picture slot", () => {
  it("sits at x 648–1128, y 132–462, 480×330, beside a 528 column", () => {
    expect(PICTURE).toEqual({
      height: 330,
      left: 648,
      radius: 8,
      top: 132,
      width: 480,
    });
    expect(PICTURE.left + PICTURE.width).toBe(CARD_WIDTH - 72);
    expect(PICTURE.top + PICTURE.height).toBe(462);
    expect(PICTURE.top + PICTURE.height).toBeLessThan(CARD_HEIGHT);
    expect(PICTURE_COLUMN_WIDTH).toBe(528);
    expect(72 + PICTURE_COLUMN_WIDTH + 48).toBe(PICTURE.left);
    expect([SKETCH_WIDTH, SKETCH_HEIGHT]).toEqual([
      PICTURE.width - 2,
      PICTURE.height - 2,
    ]);
  });

  it("fits every component title whole in the 528 column", () => {
    const titles = componentTitles();
    expect(titles.length).toBeGreaterThanOrEqual(registry.items.length);
    const misfits = titles.filter((title) => {
      const fitted = fitBesideSketch(title);
      return fitted.truncated || fitted.lines.join(" ") !== cardTitle(title);
    });

    expect(misfits).toEqual([]);
  });

  it("cuts a long native title only between words", () => {
    const splits = nativeTitles().filter((title) => {
      const printed = fitBesideSketch(title).lines.join(" ").replace(/…$/u, "");
      return !`${cardTitle(title)} `.startsWith(`${printed} `);
    });

    expect(splits).toEqual([]);
  });

  it("narrows the title only when a sketch is drawn", () => {
    const title = "Chronological Timeline";
    expect(fitCardTitle({ kind: "item", title }).lines).toEqual([
      "Chronological Timeline",
    ]);
    expect(
      fitCardTitle({ kind: "item", sketch: "timeline", title }).lines,
    ).toEqual(["Chronological", "Timeline"]);
  });
});

describe("getOgSketchKind", () => {
  it.each([
    ["data-table", "data", "table"],
    ["area-chart", "data", "chart"],
    ["route-map", "data-display", "map"],
    ["sidebar", "navigation", "nav"],
    ["search-bar", "form", "input"],
    ["alert-dialog", "overlay", "dialog"],
    ["agent-activity", "ai", "chat"],
    ["table-of-contents", "navigation", "nav"],
  ])("draws %s (%s) as %s", (name, category, kind) => {
    expect(getOgSketchKind({ category, name })).toBe(kind);
  });

  it.each([
    ["accordion", "content"],
    ["progress-bar", "data"],
    ["qr-code", "utility"],
    ["keyboard-shortcuts-help", "overlay"],
    ["animated-beam", "data-display"],
  ])("keeps the text card for %s (%s)", (name, category) => {
    expect(getOgSketchKind({ category, name })).toBeUndefined();
  });

  it("maps every registry component from its slug and category alone", () => {
    const kinds = registry.items.map((item) =>
      getOgSketchKind({ category: item.category, name: item.name }),
    );
    const drawn = kinds.filter((kind) => kind !== undefined);

    expect(drawn.length).toBeGreaterThan(kinds.length / 2);
    expect(kinds.length - drawn.length).toBeGreaterThan(0);
  });
});
