import { describe, expect, it } from "vitest";

import {
  balance,
  cardText,
  clamp,
  columns,
  type FitStep,
  fitText,
  printLine,
  wrap,
} from "./og-fit";

const STEPS: readonly [FitStep, ...FitStep[]] = [
  { lineHeight: 1.05, maxLines: 1, size: 88 },
  { lineHeight: 1.08, maxLines: 2, size: 72 },
  { lineHeight: 1.12, maxLines: 3, size: 48 },
];

describe("columns", () => {
  it("counts 0.58em glyphs across the width", () => {
    expect(columns(1056, 88)).toBe(20);
    expect(columns(1056, 72)).toBe(25);
    expect(columns(1056, 48)).toBe(37);
    expect(columns(900, 28)).toBe(55);
    expect(columns(10, 88)).toBe(1);
  });
});

describe("wrap", () => {
  it("breaks at words and hard-breaks a word longer than a line", () => {
    expect(wrap("Routing Assignment Panel", 12)).toEqual([
      "Routing",
      "Assignment",
      "Panel",
    ]);
    expect(wrap("abcdefghij kl", 4)).toEqual(["abcd", "efgh", "ij", "kl"]);
  });

  it("keeps a no-break space inside its word", () => {
    expect(wrap("Les PME\u202F: un outil", 6)).toEqual([
      "Les",
      "PME\u202F:",
      "un",
      "outil",
    ]);
  });
});

describe("balance", () => {
  it("keeps the line count and evens the lines out", () => {
    const text = "Keyboard Shortcuts Help Dialog";
    expect(wrap(text, 24)).toEqual(["Keyboard Shortcuts Help", "Dialog"]);
    expect(balance(text, 24)).toEqual(["Keyboard Shortcuts", "Help Dialog"]);
  });
});

describe("balance never splits a word that fits", () => {
  it("keeps the measure at least as wide as the longest word", () => {
    expect(balance("Superlongword ab", 13)).toEqual(["Superlongword", "ab"]);
    expect(balance("NavigationMenu / Viewport Item", 20)).toEqual([
      "NavigationMenu",
      "/ Viewport Item",
    ]);
  });
});

describe("clamp", () => {
  it("ends the last kept line with an ellipsis at a word", () => {
    expect(clamp(["one two", "three four", "five"], 2, 10)).toEqual([
      "one two",
      "three…",
    ]);
  });

  it("drops trailing punctuation before the ellipsis", () => {
    expect(clamp(["a b,", "c"], 1, 10)).toEqual(["a b…"]);
  });

  it("cuts words until the ellipsis fits the measure", () => {
    expect(clamp(["alpha beta", "gamma"], 1, 10)).toEqual(["alpha…"]);
  });
});

describe("fitText", () => {
  it("takes the largest step that fits on its line budget", () => {
    expect(fitText("Button", STEPS, { width: 1056 })).toMatchObject({
      lines: ["Button"],
      size: 88,
      truncated: false,
    });
  });

  it("steps the size down for a long title, with balanced lines", () => {
    const fit = fitText("Keyboard Shortcuts Help Dialog", STEPS, {
      width: 1056,
    });
    expect(fit).toMatchObject({ size: 72, truncated: false });
    expect(fit.lines).toEqual(["Keyboard Shortcuts", "Help Dialog"]);
    expect(fit.lines.every((line) => line.length <= columns(1056, 72))).toBe(
      true,
    );
  });

  it("skips a step whose measure would split a word", () => {
    const fit = fitText("Chronological Timeline", STEPS, { width: 528 });
    expect(columns(528, 72)).toBe(12);
    expect(fit).toMatchObject({ size: 48, truncated: false });
    expect(fit.lines).toEqual(["Chronological", "Timeline"]);
  });

  it("clamps with an ellipsis when no step fits", () => {
    const fit = fitText("word ".repeat(80).trim(), STEPS, { width: 1056 });
    expect(fit.truncated).toBe(true);
    expect(fit.size).toBe(48);
    expect(fit.lines).toHaveLength(3);
    expect(fit.lines.at(-1)).toMatch(/…$/u);
  });
});

describe("cardText", () => {
  it("drops glyphs the font files do not draw", () => {
    expect(cardText("Chart 📈 図表 ✓ ready")).toBe("Chart ✓ ready");
    expect(cardText("a\u00AD\u0180\u2047b")).toBe("ab");
  });

  it("keeps Latin accents, punctuation and no-break spaces", () => {
    expect(cardText("Sélecteur — « date »\u00A0!")).toBe(
      "Sélecteur — « date »\u00A0!",
    );
  });

  it("normalizes to NFC and collapses whitespace", () => {
    expect(cardText("  Sélecteur\n\tde  date ")).toBe("Sélecteur de date");
  });
});

describe("printLine", () => {
  it("prints no-break spaces as spaces", () => {
    expect(printLine("PME\u202F: un\u00A0outil")).toBe("PME : un outil");
  });
});
