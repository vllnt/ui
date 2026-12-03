import { describe, expect, it } from "vitest";

import { getOgPreviewKind, OG_PREVIEW_KINDS } from "./og-preview-kind";
import { registry } from "./registry";

describe("getOgPreviewKind", () => {
  it.each([
    ["button", "core", "button"],
    ["bar-chart", "data", "chart"],
    ["dialog", "overlay", "dialog"],
    ["data-table", "data", "table"],
    ["text-field", "form", "input"],
    ["site-shell", "navigation", "nav"],
    ["badge", "core", "badge"],
    ["globe-3d", "data-display", "map"],
    ["typography", "core", "text"],
    ["progressive-blur", "utility", "tile"],
  ])("draws %s (%s) as %s", (name, category, kind) => {
    expect(getOgPreviewKind({ category, name })).toBe(kind);
  });

  it("falls back to the category, then to the tile", () => {
    expect(getOgPreviewKind({ category: "ai", name: "agent-activity" })).toBe(
      "chat",
    );
    expect(getOgPreviewKind({ category: "utility", name: "cursor" })).toBe(
      "tile",
    );
    expect(getOgPreviewKind({ name: "" })).toBe("tile");
  });

  it("gives every registry component a known preview, and uses every preview", () => {
    const kinds = new Set(registry.items.map((item) => getOgPreviewKind(item)));

    expect([...kinds].sort()).toEqual([...OG_PREVIEW_KINDS].sort());
  });
});
