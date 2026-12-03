/**
 * Text fitting for the share cards. Every JetBrains Mono glyph advances 0.6em,
 * so a line's width is its length times `0.6 × size`: the card breaks its own
 * lines with that math and renders one element per line, and the renderer
 * never wraps them again. Same rules as the vllnt sites' cards.
 */

/** The advance of a JetBrains Mono glyph, in em. */
export const MONO_ADVANCE = 0.6;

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
  /** Letter spacing in em; negative tightens. */
  readonly tracking?: number;
  /** Line width in px. */
  readonly width: number;
};

/**
 * The glyph count of one line.
 *
 * @param width - the line width in px
 * @param size - the font size in px
 * @param tracking - letter spacing in em (negative tightens)
 * @returns the column count, at least 1
 * @example
 * columns(1056, 88); // 20
 */
export function columns(width: number, size: number, tracking = 0): number {
  return Math.max(1, Math.floor(width / (size * (MONO_ADVANCE + tracking))));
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
 * The greedy wrap's line count at the narrowest measure that keeps it, so
 * the lines come out as even as they can.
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
  const narrowest = Math.ceil(text.length / greedy.length);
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
 * budget wins; when none fits, the last step clamps the text with "…".
 *
 * @param text - the text, already passed through {@link cardText}
 * @param steps - size steps, largest first
 * @param box - the line width and the letter spacing
 * @returns the lines and the chosen step
 * @example
 * fitText("Button", [{ lineHeight: 1.05, maxLines: 1, size: 88 }], { width: 1056 });
 */
export function fitText(
  text: string,
  steps: readonly [FitStep, ...FitStep[]],
  { tracking = 0, width }: FitBox,
): FitResult {
  const fitted = steps
    .map((step) => ({
      lines: balance(text, columns(width, step.size, tracking)),
      step,
    }))
    .find(({ lines, step }) => lines.length <= step.maxLines);
  if (fitted) return { ...fitted.step, lines: fitted.lines, truncated: false };

  const last = steps.at(-1) ?? steps[0];
  const cols = columns(width, last.size, tracking);
  return {
    lineHeight: last.lineHeight,
    lines: clamp(wrap(text, cols), last.maxLines, cols),
    size: last.size,
    truncated: true,
  };
}

/**
 * Characters the card's font files draw for sure: ASCII, Latin-1 and Latin
 * Extended, some modifier letters, general punctuation, the euro and
 * trademark signs, four arrows and the minus. Any other character would make
 * the renderer download a fallback font while it draws, so the card drops it.
 */
const UNDRAWABLE =
  /[^ -~\u00A0-\u024F\u02BB\u02BC\u02C6\u02DA\u02DC\u2000-\u206F\u20AC\u2122\u2190-\u2193\u2212]/gu;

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
