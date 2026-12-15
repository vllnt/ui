/*
 * Test support, never shipped. Finds literal Tailwind palette classes such as
 * `bg-red-500` in a source file. They skip the theme tokens, so they skip the
 * contrast the theme guarantees for light and dark.
 */

const PALETTE_CLASS =
  /\b(?:bg|border|fill|from|ring|stroke|text|to|via)-(?:amber|blue|cyan|emerald|fuchsia|gray|green|indigo|lime|neutral|orange|pink|purple|red|rose|sky|slate|stone|teal|violet|yellow|zinc)-\d{2,3}\b/g;

/** Every literal palette class in `source`, in order. */
export function paletteClasses(source: string): string[] {
  return source.match(PALETTE_CLASS) ?? [];
}
