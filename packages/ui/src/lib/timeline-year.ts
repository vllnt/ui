import { clamp } from "./clamp";

/**
 * Writes a year with its era: a negative year as `500 BCE`, any other as
 * `500 CE`.
 *
 * @param year - the year; negative for before the common era.
 * @returns the year without its sign, then `BCE` or `CE`.
 * @example
 * formatEraYear(-44); // "44 BCE"
 */
export function formatEraYear(year: number): string {
  if (year < 0) return `${Math.abs(year).toString()} BCE`;
  return `${year.toString()} CE`;
}

/**
 * Places a year on a timeline that runs from `start` to `end`.
 *
 * @param year - the year to place.
 * @param start - the year at the left end.
 * @param end - the year at the right end.
 * @returns the position from 0 to 100, or 0 when `end` is not after `start`.
 * Years outside the timeline stay at an end.
 * @example
 * yearToPercent(1500, 1000, 2000); // 50
 */
export function yearToPercent(
  year: number,
  start: number,
  end: number,
): number {
  const span = end - start;
  if (span <= 0) return 0;
  return clamp(((year - start) / span) * 100, 0, 100);
}
