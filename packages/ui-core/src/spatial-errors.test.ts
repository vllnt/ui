import { describe, expect, it } from "vitest";

import { polarAngles, polarRadius } from "./spatial";

const count = (fn: string, value: string) =>
  `${fn} input.count is ${value}; use a whole number of 0 or more.`;
const sweep = (fn: string, value: string) =>
  `${fn} input.sweep is ${value}; use a number from -360 to 360 other than 0.`;
const startAngle = (value: string) =>
  `polarAngles input.startAngle is ${value}; use a finite number of degrees (0 is the top, clockwise).`;
const targetMin = (value: string) =>
  `polarRadius input.targetMin is ${value}; use a finite number of 0 or more (the diameter of one item).`;
const gap = (value: string) =>
  `polarRadius input.gap is ${value}; use a finite number (the space kept between item edges).`;
const spacing = (value: string) =>
  `polarRadius input.targetMin + input.gap is ${value}; use values whose sum is finite and 0 or more.`;

const rows: readonly (readonly [
  name: string,
  run: () => unknown,
  message: string,
])[] = [
  [
    "a negative count",
    () => polarAngles({ count: -1 }),
    count("polarAngles", "-1"),
  ],
  [
    "a fractional count",
    () => polarAngles({ count: 1.5 }),
    count("polarAngles", "1.5"),
  ],
  [
    "a NaN count",
    () => polarAngles({ count: Number.NaN }),
    count("polarAngles", "NaN"),
  ],
  [
    "an infinite count",
    () => polarAngles({ count: Number.POSITIVE_INFINITY }),
    count("polarAngles", "Infinity"),
  ],
  [
    "a zero sweep",
    () => polarAngles({ count: 3, sweep: 0 }),
    sweep("polarAngles", "0"),
  ],
  [
    "a sweep above 360",
    () => polarAngles({ count: 3, sweep: 361 }),
    sweep("polarAngles", "361"),
  ],
  [
    "a sweep below -360",
    () => polarAngles({ count: 3, sweep: -361 }),
    sweep("polarAngles", "-361"),
  ],
  [
    "a NaN sweep",
    () => polarAngles({ count: 3, sweep: Number.NaN }),
    sweep("polarAngles", "NaN"),
  ],
  [
    "an infinite sweep",
    () => polarAngles({ count: 3, sweep: Number.POSITIVE_INFINITY }),
    sweep("polarAngles", "Infinity"),
  ],
  [
    "a NaN start angle",
    () => polarAngles({ count: 3, startAngle: Number.NaN }),
    startAngle("NaN"),
  ],
  [
    "an infinite start angle",
    () => polarAngles({ count: 3, startAngle: Number.POSITIVE_INFINITY }),
    startAngle("Infinity"),
  ],
  [
    "a start angle with no items",
    () => polarAngles({ count: 0, startAngle: Number.NEGATIVE_INFINITY }),
    startAngle("-Infinity"),
  ],
  [
    "a negative radius count",
    () => polarRadius({ count: -1, targetMin: 44 }),
    count("polarRadius", "-1"),
  ],
  [
    "a fractional radius count",
    () => polarRadius({ count: 2.5, targetMin: 44 }),
    count("polarRadius", "2.5"),
  ],
  [
    "a zero radius sweep",
    () => polarRadius({ count: 3, sweep: 0, targetMin: 44 }),
    sweep("polarRadius", "0"),
  ],
  [
    "a radius sweep above 360",
    () => polarRadius({ count: 3, sweep: 400, targetMin: 44 }),
    sweep("polarRadius", "400"),
  ],
  [
    "a NaN target size",
    () => polarRadius({ count: 3, targetMin: Number.NaN }),
    targetMin("NaN"),
  ],
  [
    "an infinite target size",
    () => polarRadius({ count: 3, targetMin: Number.POSITIVE_INFINITY }),
    targetMin("Infinity"),
  ],
  [
    "a NaN gap",
    () => polarRadius({ count: 3, gap: Number.NaN, targetMin: 44 }),
    gap("NaN"),
  ],
  [
    "a gap that cancels the target size",
    () => polarRadius({ count: 3, gap: -50, targetMin: 44 }),
    spacing("-6"),
  ],
  [
    "a negative target size",
    () => polarRadius({ count: 3, targetMin: -1 }),
    targetMin("-1"),
  ],
  [
    "a negative target size for one item",
    () => polarRadius({ count: 1, targetMin: -1 }),
    targetMin("-1"),
  ],
  [
    "a negative target size that a positive gap would offset",
    () => polarRadius({ count: 3, gap: 10, targetMin: -1 }),
    targetMin("-1"),
  ],
  [
    "a target size and gap that overflow",
    () => polarRadius({ count: 3, gap: 1e308, targetMin: 1e308 }),
    spacing("Infinity"),
  ],
];

describe("ring errors", () => {
  it.each(rows)(
    "rejects %s with a RangeError that names the field, the value and what to use",
    (_name, run, message) => {
      expect(run).toThrow(RangeError);
      expect(run).toThrow(new RangeError(message));
    },
  );
});
