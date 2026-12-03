import { describe, expect, it } from "vitest";

import { formatEraYear, yearToPercent } from "./timeline-year";

describe("formatEraYear", () => {
  it("writes a negative year as BCE without the sign", () => {
    expect(formatEraYear(-44)).toBe("44 BCE");
    expect(formatEraYear(-3000)).toBe("3000 BCE");
  });

  it("writes zero and positive years as CE", () => {
    expect(formatEraYear(0)).toBe("0 CE");
    expect(formatEraYear(1969)).toBe("1969 CE");
  });
});

describe("yearToPercent", () => {
  it("places a year between the two ends", () => {
    expect(yearToPercent(1500, 1000, 2000)).toBe(50);
    expect(yearToPercent(1000, 1000, 2000)).toBe(0);
    expect(yearToPercent(2000, 1000, 2000)).toBe(100);
  });

  it("works across the common era", () => {
    expect(yearToPercent(0, -500, 500)).toBe(50);
  });

  it("keeps a year outside the timeline at an end", () => {
    expect(yearToPercent(900, 1000, 2000)).toBe(0);
    expect(yearToPercent(2100, 1000, 2000)).toBe(100);
  });

  it("gives 0 when the timeline has no length", () => {
    expect(yearToPercent(1500, 2000, 2000)).toBe(0);
    expect(yearToPercent(1500, 2000, 1000)).toBe(0);
  });
});
