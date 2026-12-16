import { createHash } from "node:crypto";

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { requireElement } from "../../../__tests__/require-element";

import { VllntMark } from "./vllnt-mark";

/**
 * What the Penpot atom of the mark draws, as the number of rectangles and the
 * first 16 hex digits of the sha256 of the `d` attribute, per shade. The
 * fingerprints pin the geometry, so a change to the grid, the shade opacities
 * or the number format fails here.
 */
const EXPECTED_SHADES = [
  { fingerprint: "049ffb310a1fe6b3", opacity: "1", runs: 26 },
  { fingerprint: "dd074368fd5c6610", opacity: "0.75", runs: 12 },
  { fingerprint: "95ff1f17aa205903", opacity: "0.5", runs: 13 },
  { fingerprint: "ec5977362a3def2b", opacity: "0.25", runs: 13 },
] as const;

const fingerprint = (value: string): string =>
  createHash("sha256").update(value).digest("hex").slice(0, 16);

const countRuns = (pathData: string): number => pathData.split("M").length - 1;

/** The `fill-opacity` of a path: an opaque path leaves the attribute out. */
const opacityOf = (path: Element): string =>
  path.getAttribute("fill-opacity") ?? "1";

const renderMark = (
  props: Parameters<typeof VllntMark>[0] = {},
): { mark: HTMLElement; paths: HTMLElement[] } => {
  const { container } = render(<VllntMark {...props} />);
  const mark = requireElement(container, "svg");
  return { mark, paths: [...mark.querySelectorAll<HTMLElement>("path")] };
};

describe("VllntMark geometry", () => {
  it("draws one path per shade, from opaque to faint", () => {
    const { paths } = renderMark();
    expect(paths.map(opacityOf)).toEqual(
      EXPECTED_SHADES.map((shade) => shade.opacity),
    );
    expect(paths[0]).not.toHaveAttribute("fill-opacity");
  });

  it.each(EXPECTED_SHADES)(
    "draws the shade $opacity as $runs rectangles with the expected path data",
    ({ fingerprint: expected, opacity, runs }) => {
      const { paths } = renderMark();
      const path = paths.find((candidate) => opacityOf(candidate) === opacity);
      const pathData = path?.getAttribute("d") ?? "";
      expect(countRuns(pathData)).toBe(runs);
      expect(fingerprint(pathData)).toBe(expected);
    },
  );

  it("writes a whole number with one decimal, like the Penpot atom", () => {
    const { paths } = renderMark();
    expect(paths[0]?.getAttribute("d")).toMatch(
      /^M28\.896 58\.824h231\.166v58\.824h-231\.166z/,
    );
    expect(paths[2]?.getAttribute("d")).toMatch(
      /^M0\.0 0\.0h260\.062v58\.824h-260\.062z/,
    );
  });

  it("is 895.769 by 1000 units, trimmed to the inked columns", () => {
    const { mark } = renderMark();
    expect(mark.getAttribute("viewBox")?.split(" ")).toEqual([
      "0",
      "0",
      "895.769",
      "1000",
    ]);
  });

  it("takes its colour from the text colour and nothing else", () => {
    const { mark, paths } = renderMark();
    expect(paths.map((path) => path.getAttribute("fill"))).toEqual(
      Array.from({ length: 4 }, () => "currentColor"),
    );
    expect(mark.outerHTML).not.toMatch(/#[\da-f]{3,8}\b|rgb|hsl|stroke/i);
  });
});

describe("VllntMark size", () => {
  it("is 24 px high by default", () => {
    const { mark } = renderMark();
    expect(mark).toHaveAttribute("height", "24");
    expect(mark).toHaveAttribute("width", "21.5");
  });

  it.each([
    [20, "17.92"],
    [24, "21.5"],
    [32, "28.66"],
  ] as const)("is %i px high and %s px wide", (size, width) => {
    const { mark } = renderMark({ size });
    expect(mark).toHaveAttribute("height", String(size));
    expect(mark).toHaveAttribute("width", width);
  });
});

describe("VllntMark accessibility", () => {
  it("is decorative without a title: hidden, not focusable, no role", () => {
    const { mark } = renderMark();
    expect(mark).toHaveAttribute("aria-hidden", "true");
    expect(mark).toHaveAttribute("focusable", "false");
    expect(mark).not.toHaveAttribute("role");
    expect(mark.querySelector("title")).toBeNull();
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("is an image with a name when it has a title", () => {
    const { mark } = renderMark({ title: "vllnt" });
    expect(mark).toHaveAttribute("role", "img");
    expect(mark).not.toHaveAttribute("aria-hidden");
    expect(requireElement(mark, "title")).toHaveTextContent("vllnt");
    expect(screen.getByRole("img", { name: "vllnt" })).toBe(mark);
  });

  it("stays decorative when the title is empty", () => {
    const { mark } = renderMark({ title: "" });
    expect(mark).toHaveAttribute("aria-hidden", "true");
    expect(mark).not.toHaveAttribute("role");
    expect(mark.querySelector("title")).toBeNull();
  });
});

describe("VllntMark props", () => {
  it("passes className through and keeps the mark from shrinking", () => {
    const { mark } = renderMark({ className: "text-primary ml-2" });
    expect(mark).toHaveClass("text-primary", "ml-2", "shrink-0");
  });

  it("passes other SVG props through", () => {
    const { container } = render(<VllntMark data-testid="brand" id="mark" />);
    const mark = requireElement(container, "svg");
    expect(mark).toHaveAttribute("data-testid", "brand");
    expect(mark).toHaveAttribute("id", "mark");
  });
});
