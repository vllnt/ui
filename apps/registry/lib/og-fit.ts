/**
 * Text fitting for the share cards. JetBrains Mono is a monospace font, so
 * a line's width is its length times `0.58 × size` (see {@link GLYPH_WIDTH}):
 * the card breaks its own lines with that math and renders one element per
 * line, and the renderer never wraps them again. Same rules as the vllnt
 * sites' cards.
 */

import { CARD_GLYPH_RANGES } from "./og-glyphs";

/**
 * The width one glyph takes in the column math, in em: JetBrains Mono
 * advances 0.6em, and the title's -0.02em tracking takes it to 0.58. The
 * shared card rules use 0.58 for every text, which leaves the untracked lead
 * a little slack at the end of its lines.
 */
export const GLYPH_WIDTH = 0.58;

/** One size step: font size, line height and the most lines it may take. */
export type FitStep = {
  readonly lineHeight: number;
  readonly maxLines: number;
  readonly size: number;
};

/** The fitted text: its lines and the step that set them. */
export type FitResult = {
  readonly lineHeight: number;
  readonly lines: readonly string[];
  readonly size: number;
  /** True when no step fits, so the last step cuts the text with "…". */
  readonly truncated: boolean;
};

/** The box the text fits in. */
export type FitBox = {
  /** Line width in px. */
  readonly width: number;
};

/**
 * The glyph count of one line: `floor(width / (size × 0.58))`.
 *
 * @param width - the line width in px
 * @param size - the font size in px
 * @returns the column count, at least 1
 * @example
 * columns(1056, 88); // 20
 */
export function columns(width: number, size: number): number {
  return Math.max(1, Math.floor(width / (size * GLYPH_WIDTH)));
}

/**
 * A word cut into pieces of at most `cols` glyphs.
 *
 * @param word - one word
 * @param cols - glyphs per line
 * @returns the pieces, in order
 */
function chunks(word: string, cols: number): string[] {
  return Array.from({ length: Math.ceil(word.length / cols) }, (_, index) =>
    word.slice(index * cols, (index + 1) * cols),
  );
}

/**
 * Greedy word wrap at `cols` glyphs. A no-break space stays inside its word,
 * and a word longer than a line breaks hard.
 *
 * @param text - one paragraph
 * @param cols - glyphs per line
 * @returns the lines
 * @example
 * wrap("Routing Assignment Panel", 12); // ["Routing", "Assignment", "Panel"]
 */
export function wrap(text: string, cols: number): string[] {
  const pieces = text
    .split(/ +/u)
    .filter(Boolean)
    .flatMap((word) =>
      chunks(word, cols).map((piece, index) => ({ hard: index > 0, piece })),
    );
  return pieces.reduce<string[]>((lines, { hard, piece }) => {
    const last = lines.at(-1);
    if (last === undefined || hard || last.length + 1 + piece.length > cols) {
      return [...lines, piece];
    }
    return [...lines.slice(0, -1), `${last} ${piece}`];
  }, []);
}

/**
 * The glyph count of the longest word, the narrowest measure that splits no
 * word.
 *
 * @param text - one paragraph
 * @returns the longest word's length
 */
function longestWord(text: string): number {
  return Math.max(0, ...text.split(/ +/u).map((word) => word.length));
}

/**
 * The greedy wrap's line count at the narrowest measure that keeps it, so
 * the lines come out as even as they can. The measure never drops below the
 * longest word, so balancing never splits a word that fits on a line.
 *
 * @param text - one paragraph
 * @param cols - the widest measure in glyphs
 * @returns the balanced lines
 * @example
 * balance("Keyboard Shortcuts Help Dialog", 24); // ["Keyboard Shortcuts", "Help Dialog"]
 */
export function balance(text: string, cols: number): string[] {
  const greedy = wrap(text, cols);
  if (greedy.length < 2) return greedy;
  const narrowest = Math.min(
    cols,
    Math.max(Math.ceil(text.length / greedy.length), longestWord(text)),
  );
  const measures = Array.from(
    { length: Math.max(0, cols - narrowest) },
    (_, index) => narrowest + index,
  );
  const measure = measures.find(
    (candidate) => wrap(text, candidate).length <= greedy.length,
  );
  return measure === undefined ? greedy : wrap(text, measure);
}

const TRAILING_PUNCTUATION = /[\s,.:;–-]+$/u;

/**
 * A line shortened, a word at a time, until it ends on a whole word and leaves room
 * for "…".
 *
 * @param line - the last kept line
 * @param cols - glyphs per line
 * @returns the shortened line, without the ellipsis
 */
function trimForEllipsis(line: string, cols: number): string {
  const trimmed = line.replace(TRAILING_PUNCTUATION, "");
  if (trimmed.length + 1 <= cols) return trimmed;
  const space = trimmed.lastIndexOf(" ");
  return trimForEllipsis(
    space > 0 ? trimmed.slice(0, space) : trimmed.slice(0, -1),
    cols,
  );
}

/**
 * Keeps `max` lines and ends the last one with "…" at a word boundary.
 *
 * @param lines - the wrapped lines
 * @param max - the line budget
 * @param cols - glyphs per line
 * @returns at most `max` lines
 * @example
 * clamp(["one two", "three four", "five"], 2, 10); // ["one two", "three…"]
 */
export function clamp(
  lines: readonly string[],
  max: number,
  cols: number,
): string[] {
  if (lines.length <= max) return [...lines];
  const kept = lines.slice(0, max - 1);
  return [...kept, `${trimForEllipsis(lines[max - 1] ?? "", cols)}…`];
}

/**
 * Fits text into a box: the largest step whose balanced wrap fits its line
 * budget, with no word split across lines, wins; when none fits, the last
 * step clamps the text with "…".
 *
 * @param text - the text, already passed through {@link cardText}
 * @param steps - size steps, largest first
 * @param box - the line width
 * @returns the lines and the chosen step
 * @example
 * fitText("Button", [{ lineHeight: 1.05, maxLines: 1, size: 88 }], { width: 1056 });
 */
export function fitText(
  text: string,
  steps: readonly [FitStep, ...FitStep[]],
  { width }: FitBox,
): FitResult {
  const fitted = steps
    .map((step) => ({ cols: columns(width, step.size), step }))
    .filter(({ cols }) => longestWord(text) <= cols)
    .map(({ cols, step }) => ({ lines: balance(text, cols), step }))
    .find(({ lines, step }) => lines.length <= step.maxLines);
  if (fitted) return { ...fitted.step, lines: fitted.lines, truncated: false };

  const last = steps.at(-1) ?? steps[0];
  const cols = columns(width, last.size);
  return {
    lineHeight: last.lineHeight,
    lines: clamp(wrap(text, cols), last.maxLines, cols),
    size: last.size,
    truncated: true,
  };
}

/** A code point as a regular expression escape, e.g. `\u{2026}`. */
function escape(point: number): string {
  return `\\u{${point.toString(16)}}`;
}

/**
 * Any character outside {@link CARD_GLYPH_RANGES}, the glyphs both card fonts
 * draw. The renderer would download a fallback font for such a character
 * while it draws, so the card drops it. The narrow no-break space passes:
 * {@link printLine} prints it as a space.
 */
const UNDRAWABLE = new RegExp(
  `[^${CARD_GLYPH_RANGES.map(([first, last]) =>
    first === last ? escape(first) : `${escape(first)}-${escape(last)}`,
  ).join("")}\\u{202f}]`,
  "gu",
);

/**
 * Text as the card sets it: NFC, plain spaces (no-break spaces stay), no
 * undrawable glyph. Print each line through {@link printLine}.
 *
 * @param text - any user-facing string
 * @returns the cleaned text
 * @example
 * cardText("Chart 📈 ready"); // "Chart ready"
 */
export function cardText(text: string): string {
  return text
    .normalize("NFC")
    .replaceAll(/[^\S\u00A0\u202F]/gu, " ")
    .replaceAll(UNDRAWABLE, "")
    .replaceAll(/ {2,}/gu, " ")
    .trim();
}

/**
 * A fitted line as the renderer prints it: the font has no narrow no-break
 * space, so every no-break space prints as a space.
 *
 * @param line - one fitted line
 * @returns the printable line
 * @example
 * printLine("PME\u202F: un outil"); // "PME : un outil"
 */
export function printLine(line: string): string {
  return line.replaceAll(/[\u00A0\u202F]/gu, " ");
}
