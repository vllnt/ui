import { describe, expect, it } from "vitest";

import { received } from "./received";

describe("received", () => {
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
