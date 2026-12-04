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

/**
 * The native pages whose meta title, "{title} for React and React Native",
 * runs past three lines of the 528 column. The page passes the plain title
 * to the card (`pageMetadata({ card: { title } })`), so the image never
 * paints the long one; `lib/og.test.ts` checks that split.
 */
const LONG_NATIVE = [
  "animated-testimonials",
  "interactive-timeline",
  "presence-sync-indicator",
] as const;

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

  it("paints the plain title of the long native pages, whole", () => {
    const longMeta = LONG_NATIVE.flatMap((slug) => {
      const item = registry.items.find((entry) => entry.name === slug);
      return [en, fr].map((messages) =>
        messages.pages.component.nativeMetaTitle.replace(
          "{title}",
          item?.title ?? slug,
        ),
      );
    });
    expect(
      longMeta.filter((title) => fitBesideSketch(title).truncated),
    ).toHaveLength(5);

    const painted = LONG_NATIVE.map(
      (slug) => registry.items.find((entry) => entry.name === slug)?.title,
    );
    expect(painted).toEqual([
      "Animated Testimonials",
      "Interactive Timeline",
      "Presence Sync Indicator",
    ]);
    const fitted = painted.map((title) => fitBesideSketch(title ?? ""));
    expect(fitted.map((fit) => fit.truncated)).toEqual([false, false, false]);
    expect(fitted.map((fit) => fit.lines.join(" "))).toEqual(painted);
    expect(fitted.flatMap((fit) => fit.lines).join("")).not.toContain("…");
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
    ["gantt-chart", "data", "timeline"],
    ["code-block", "content", "text"],
    ["command", "overlay", "dialog"],
  ])("draws %s (%s) as %s", (name, category, kind) => {
    expect(getOgSketchKind({ category, name })).toBe(kind);
  });

  it.each([
    ["accordion", "content"],
    ["progress-bar", "data"],
    ["qr-code", "utility"],
    ["keyboard-shortcuts-help", "overlay"],
    ["animated-beam", "data-display"],
    ["zzz", "constructor"],
    ["zzz", "__proto__"],
    ["zzz", "toString"],
    ["zzz", "hasOwnProperty"],
    ["command-x", "utility"],
    ["animated-grid-pattern", "content"],
  ])("keeps the text card for %s (%s)", (name, category) => {
    expect(getOgSketchKind({ category, name })).toBeUndefined();
  });

  it.each([
    "platform",
    "transform",
    "performance",
    "footprint",
    "contour",
    "trail",
    "street",
    "feedback",
    "parameter",
    "volatile",
    "sitemap",
  ])("matches whole words only, so %s draws nothing", (name) => {
    expect(getOgSketchKind({ name })).toBeUndefined();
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
