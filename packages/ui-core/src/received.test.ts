import { describe, expect, it } from "vitest";

import { received, shortened } from "./received";

describe("shortened", () => {
  it("keeps text of 60 characters or fewer whole", () => {
    expect(shortened("")).toBe("");
    expect(shortened("a".repeat(60))).toBe("a".repeat(60));
  });

  it("cuts longer text at 60 characters and ends it with an ellipsis", () => {
    expect(shortened("a".repeat(61))).toBe(`${"a".repeat(60)}…`);
    expect(shortened("a".repeat(1_000_000))).toBe(`${"a".repeat(60)}…`);
  });
});

describe("received", () => {
  it("cuts a long string, so a huge value cannot flood a message", () => {
    expect(received("a".repeat(1_000_000))).toBe(`"${"a".repeat(60)}…"`);
  });

  it("keeps a string of 60 characters whole and cuts one of 61", () => {
    expect(received("a".repeat(60))).toBe(`"${"a".repeat(60)}"`);
    expect(received("a".repeat(61))).toBe(`"${"a".repeat(60)}…"`);
  });

  it.each([
    [undefined, "missing"],
    [JSON.parse("null"), "null"],
    ["a", '"a"'],
    ["", '""'],
    ['say "hi"', String.raw`"say \"hi\""`],
    [0, "0"],
    [-1, "-1"],
    [1.5, "1.5"],
    [Number.NaN, "NaN"],
    [Number.POSITIVE_INFINITY, "Infinity"],
    [Number.NEGATIVE_INFINITY, "-Infinity"],
    [true, "true"],
    [10n, "10"],
    [Symbol("s"), "Symbol(s)"],
    [[], "a list of 0 items"],
    [[1], "a list of 1 item"],
    [[1, 2], "a list of 2 items"],
    [{}, "an object"],
    [Object.create(null), "an object"],
    [() => 1, "a function"],
  ])("describes %s as %s", (value, text) => {
    expect(received(value)).toBe(text);
  });
});
