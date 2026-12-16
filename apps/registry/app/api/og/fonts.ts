import { readFile } from "node:fs/promises";
import path from "node:path";

/**
 * The site's own JetBrains Mono files (see `assets/fonts/jetbrains-mono`). The
 * renderer cannot read woff2, so the card uses the WOFF files of the same
 * subset: 400 for body text, 500 for titles and 600 for the brand word.
 */
const FONT_DIRECTORY = path.join(process.cwd(), "assets/fonts/jetbrains-mono");

/** A font as `ImageResponse` takes it. */
export type CardFont = {
  readonly data: ArrayBuffer;
  readonly name: "JetBrains Mono";
  readonly style: "normal";
  readonly weight: 400 | 500 | 600;
};

async function loadFont(
  file: string,
  weight: CardFont["weight"],
): Promise<CardFont> {
  const buffer = await readFile(path.join(FONT_DIRECTORY, file));
  const data = buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength,
  );
  return { data, name: "JetBrains Mono", style: "normal", weight };
}

let fonts: Promise<CardFont[]> | undefined;

/**
 * The card fonts, read once per process.
 *
 * @returns JetBrains Mono 400, 500 and 600
 */
export function loadCardFonts(): Promise<CardFont[]> {
  fonts ??= Promise.all([
    loadFont("JetBrainsMono-Regular.woff", 400),
    loadFont("JetBrainsMono-Medium.woff", 500),
    loadFont("JetBrainsMono-SemiBold.woff", 600),
  ]);
  return fonts;
}
