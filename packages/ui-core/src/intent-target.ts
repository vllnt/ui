const UNSEEN = /^\p{Default_Ignorable_Code_Point}$/u;

/**
 * The one form a target takes everywhere. Characters a reader never sees go
 * first (soft hyphen, zero width space, joiners, variation selectors: every
 * Default_Ignorable_Code_Point). Then NFKC, so fullwidth letters, ligatures
 * and circled numbers fold to plain ones. Then lowercase, and words (letters,
 * marks and numbers, with an inner apostrophe or hyphen) with one space
 * between them and nothing else kept. `’` counts as `'`. Apply it to a label,
 * a spoken target, a gesture target and an agent target before you compare
 * them.
 * @param text - A label or a target.
 * @returns The normal form, or `""` when the text holds no word.
 * @example
 * normalizeIntentTarget("Don’t save"); // "don't save"
 * normalizeIntentTarget("Co\u200Bpy"); // "copy"
 */
export function normalizeIntentTarget(text: string): string {
  const seen = Array.from(text, (char) => (UNSEEN.test(char) ? "" : char)).join(
    "",
  );
  const words =
    seen
      .normalize("NFKC")
      .toLowerCase()
      .match(/[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+)*/gu) ?? [];
  return words
    .map((word) =>
      Array.from(word, (char) => (char === "’" ? "'" : char)).join(""),
    )
    .join(" ");
}
