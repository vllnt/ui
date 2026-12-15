import { received } from "./received";

/** Most items one ring holds. Past this, split into rings or a list. */
export const MAX_ITEMS_PER_RING = 8;

function ringInput(field: string, value: number, use: string): RangeError {
  return new RangeError(`${field} is ${received(value)}; use ${use}.`);
}

function ringStep(fn: string, count: number, sweep: number): number {
  if (!Number.isInteger(count) || count < 0) {
    throw ringInput(`${fn} input.count`, count, "a whole number of 0 or more");
  }
  if (sweep === 0 || !(Math.abs(sweep) <= 360)) {
    throw ringInput(
      `${fn} input.sweep`,
      sweep,
      "a number from -360 to 360 other than 0",
    );
  }
  return sweep / count;
}

function ringSpacing(targetMin: number, gap: number): number {
  if (!Number.isFinite(targetMin) || targetMin < 0) {
    throw ringInput(
      "polarRadius input.targetMin",
      targetMin,
      "a finite number of 0 or more (the diameter of one item)",
    );
  }
  if (!Number.isFinite(gap)) {
    throw ringInput(
      "polarRadius input.gap",
      gap,
      "a finite number (the space kept between item edges)",
    );
  }
  const spacing = targetMin + gap;
  if (!Number.isFinite(spacing) || spacing < 0) {
    throw ringInput(
      "polarRadius input.targetMin + input.gap",
      spacing,
      "values whose sum is finite and 0 or more",
    );
  }
  return spacing;
}

/**
 * Where each item of a ring sits. Item `i` is at `startAngle + i * sweep / count`.
 * @param input.count - Number of items.
 * @param input.startAngle - Degrees, 0 is the top, clockwise. Finite. Default 0.
 * @param input.sweep - Degrees shared by the items, -360 to 360. Default 360.
 * @returns One angle in degrees per item.
 * @throws {RangeError} When an input is out of range. The message names the field, the value and what to use.
 */
export function polarAngles(input: {
  count: number;
  startAngle?: number;
  sweep?: number;
}): readonly number[] {
  const { count, startAngle = 0, sweep = 360 } = input;
  const step = ringStep("polarAngles", count, sweep);
  if (!Number.isFinite(startAngle)) {
    throw ringInput(
      "polarAngles input.startAngle",
      startAngle,
      "a finite number of degrees (0 is the top, clockwise)",
    );
  }
  return Array.from({ length: count }, (_, index) => startAngle + index * step);
}

/**
 * The smallest radius that keeps round items apart. Each item is a circle of
 * diameter `targetMin`. Neighbour centres are `targetMin + gap` apart, so the
 * circles never overlap and `gap` is the space between their edges. That is
 * the spacing circle of WCAG 2.5.8. Square boxes around round items can still
 * overlap at the corners. Same unit as `targetMin`. 0 for fewer than 2 items.
 * @param input.count - Number of items.
 * @param input.targetMin - Diameter of one item.
 * @param input.gap - Space kept between the edges of neighbours. Default 0.
 * @param input.sweep - Same as `polarAngles`. Default 360.
 * @returns The radius.
 * @throws {RangeError} When an input is out of range. The message names the field, the value and what to use.
 */
export function polarRadius(input: {
  count: number;
  gap?: number;
  sweep?: number;
  targetMin: number;
}): number {
  const { count, gap = 0, sweep = 360, targetMin } = input;
  const step = ringStep("polarRadius", count, sweep);
  const spacing = ringSpacing(targetMin, gap);
  return count < 2
    ? 0
    : spacing / (2 * Math.sin((Math.abs(step) * Math.PI) / 360));
}
