import { describe, expect, it } from "vitest";

import { clamp } from "./clamp";

describe("clamp", () => {
  it("returns a value inside the range as it is", () => {
    expect(clamp(5, 0, 10)).toBe(5);
  });

  it("keeps the range ends", () => {
    expect(clamp(0, 0, 10)).toBe(0);
    expect(clamp(10, 0, 10)).toBe(10);
  });

  it("limits a value below the range to the minimum", () => {
    expect(clamp(-5, 0, 10)).toBe(0);
    expect(clamp(Number.NEGATIVE_INFINITY, 0, 10)).toBe(0);
  });

  it("limits a value above the range to the maximum", () => {
    expect(clamp(15, 0, 10)).toBe(10);
    expect(clamp(Number.POSITIVE_INFINITY, 0, 10)).toBe(10);
  });

  it("works on a negative or fractional range", () => {
    expect(clamp(-0.25, -1, -0.5)).toBe(-0.5);
    expect(clamp(0.3, 0.25, 0.75)).toBe(0.3);
  });

  it("returns NaN for NaN", () => {
    expect(clamp(Number.NaN, 0, 10)).toBeNaN();
  });
});
