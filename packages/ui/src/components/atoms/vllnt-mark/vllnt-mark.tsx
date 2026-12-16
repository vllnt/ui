import type { ComponentPropsWithoutRef } from "react";

import { named } from "../../../lib/named";
import { cn } from "../../../lib/utils";

/**
 * The V letter of the vllnt ASCII preset grid: 17 rows of `█ ▓ ▒ ░` and spaces.
 * This grid is the one source of the mark. The module derives the path data
 * from it at load, so there is no second copy to keep in step.
 */
const GRID = [
  "             ▒▒▒▒▒▒▒▒▒             ░▒▒▒▒▒▒▒▒",
  "             ▒████████▓            █████████",
  "              █████████░          ▒████████",
  "               █████████          ████████▒",
  "               ░████████░        ▓███████▓",
  "                ▓████████       ░████████",
  "                 ████████▒      ████████░",
  "                 ░████████     ▒███████▒",
  "                  ▒███████▓    ███████▓",
  "                   ▓███████░  ▒███████",
  "                    ███████▓  ███████░",
  "                    ░███████░▓██████▓",
  "                     ▓██████████████",
  "                      █████████████░",
  "                      ░███████████▒",
  "                       ▒█████████▓",
  "                        ▒▒▒▒▒▒▒▒▒",
] as const;

/**
 * The grid is one square tile of 57 columns by 28 rows: the 17 letter rows sit
 * between 6 blank rows above and 5 below. A cell is 1/57 of the tile wide and
 * 1/28 of it tall.
 */
const TILE_COLUMNS = 57;
const TILE_ROWS_ABOVE = 6;
const TILE_ROWS_BELOW = 5;

/** The height of the mark in viewBox units. */
const VIEW_HEIGHT = 1000;

/** The shades from opaque to faint: a shade is an opacity, never a colour. */
const SHADES = [
  { char: "█", opacity: 1 },
  { char: "▓", opacity: 0.75 },
  { char: "▒", opacity: 0.5 },
  { char: "░", opacity: 0.25 },
] as const;

/** A horizontal run of one shade in one row. */
type Run = { char: string; column: number; length: number; row: number };

/** The rounding of the Penpot atom: 3 decimals. */
const round3 = (value: number): number => Number(value.toFixed(3));

/**
 * A number as the Penpot atom writes it: 3 decimals at most, and a whole
 * number keeps one (`0.0`, never `0`). The path data then equals the atom's
 * byte for byte.
 */
const format = (value: number): string => {
  const rounded = round3(value);
  return Number.isInteger(rounded) ? rounded.toFixed(1) : String(rounded);
};

/** Every run of equal shade characters in the grid, row by row. */
const findRuns = (grid: readonly string[]): Run[] =>
  grid.flatMap((line, row) =>
    [...line.matchAll(/([█▓▒░])\1*/gu)].map((match) => ({
      char: match[0].charAt(0),
      column: match.index,
      length: match[0].length,
      row,
    })),
  );

/**
 * Turns the grid into the mark: one rectangle per run, one path per shade, the
 * columns trimmed to the inked ones, and the height scaled to
 * {@link VIEW_HEIGHT}.
 *
 * @param grid - The rows of the letter.
 * @returns the `viewBox`, the width over the height, and one path per shade.
 */
const buildMark = (
  grid: readonly string[],
): {
  aspect: number;
  paths: readonly { d: string; opacity: number }[];
  viewBox: string;
} => {
  const runs = findRuns(grid);
  const cellWidth = 1 / TILE_COLUMNS;
  const cellHeight = 1 / (TILE_ROWS_ABOVE + grid.length + TILE_ROWS_BELOW);
  const scale = VIEW_HEIGHT / (grid.length * cellHeight);
  const left = Math.min(...runs.map((run) => run.column));
  const right = Math.max(...runs.map((run) => run.column + run.length));
  const width = round3((right - left) * cellWidth * scale);
  const height = format(cellHeight * scale);
  const rectangle = (run: Run): string => {
    const runWidth = format(run.length * cellWidth * scale);
    const x = format((run.column - left) * cellWidth * scale);
    const y = format(run.row * cellHeight * scale);
    return `M${x} ${y}h${runWidth}v${height}h-${runWidth}z`;
  };
  return {
    aspect: width / VIEW_HEIGHT,
    paths: SHADES.map(({ char, opacity }) => ({
      d: runs
        .filter((run) => run.char === char)
        .map((run) => rectangle(run))
        .join(""),
      opacity,
    })).filter((path) => path.d !== ""),
    viewBox: `0 0 ${format(width)} ${VIEW_HEIGHT}`,
  };
};

const MARK = /* @__PURE__ */ buildMark(GRID);

/** Props for {@link VllntMark}. */
export type VllntMarkProps = Omit<
  ComponentPropsWithoutRef<"svg">,
  "children" | "height" | "viewBox" | "width"
> & {
  /** The height of the mark in px: 20, 24 or 32. The width follows from it. */
  size?: 20 | 24 | 32;
  /**
   * The accessible name. Without it the mark is decorative and hidden from
   * assistive technology: name the link or button that wraps it instead.
   */
  title?: string;
};

/**
 * The V mark of the vllnt brand, as an inline SVG. It draws in `currentColor`,
 * so it follows the text colour in light and dark. The shades of the letter are
 * opacities of that one colour.
 *
 * Without `title` the mark is decorative. Put it in a link and name the link,
 * e.g. "vllnt" or "vllnt oss".
 *
 * @example
 * <a aria-label="vllnt" href="/"><VllntMark /></a>
 */
const VllntMark = /* @__PURE__ */ named(
  "VllntMark",
  ({
    className,
    size = 24,
    title,
    ...props
  }: VllntMarkProps): React.ReactElement => {
    const hasTitle = title !== undefined && title !== "";
    return (
      <svg
        {...props}
        aria-hidden={hasTitle ? undefined : true}
        className={cn("shrink-0", className)}
        focusable="false"
        height={size}
        role={hasTitle ? "img" : undefined}
        viewBox={MARK.viewBox}
        width={Math.round(size * MARK.aspect * 100) / 100}
      >
        {hasTitle ? <title>{title}</title> : undefined}
        {MARK.paths.map(({ d, opacity }) => (
          <path
            d={d}
            fill="currentColor"
            fillOpacity={opacity === 1 ? undefined : opacity}
            key={opacity}
          />
        ))}
      </svg>
    );
  },
);

export { VllntMark };
