/**
 * Limits a number to a range.
 *
 * @param value - the number to limit.
 * @param min - the lowest result.
 * @param max - the highest result. It must not be below `min`.
 * @returns `value`, or `min` or `max` when `value` is outside the range.
 * @example
 * clamp(120, 0, 100); // 100
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
