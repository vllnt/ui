import localFont from "next/font/local";

/**
 * JetBrains Mono, the font the theme names in `--font-sans` and
 * `--font-mono`, served from the site itself. The faces declare the family as
 * `"JetBrains Mono"`, so the theme's font stack resolves to them with no
 * change to the theme. Mono fallbacks share its 0.6em advance, so the swap
 * keeps line lengths.
 *
 * Put `brandFont.variable` on `<html>` in each root layout: the class loads
 * the faces and preloads the files.
 */
export const brandFont = localFont({
  adjustFontFallback: false,
  declarations: [{ prop: "font-family", value: "JetBrains Mono" }],
  display: "swap",
  src: [
    {
      path: "../assets/fonts/jetbrains-mono/JetBrainsMono-Regular.woff2",
      style: "normal",
      weight: "400",
    },
    {
      path: "../assets/fonts/jetbrains-mono/JetBrainsMono-Medium.woff2",
      style: "normal",
      weight: "500",
    },
    {
      path: "../assets/fonts/jetbrains-mono/JetBrainsMono-SemiBold.woff2",
      style: "normal",
      weight: "600",
    },
  ],
  variable: "--font-brand",
});
