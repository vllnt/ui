# Renderer styles

`pnpm renderers test styles` resolves Badge's shared recipe and compiles a standalone stylesheet into a disposable directory. The test uses the workspace's Playwright Chromium. The build uses `packages/ui/styles.css`, the web Tailwind preset and explicit renderer sources.

Load the compiled `styles.css` once per page. It applies Tailwind's global reset, the UI border and body defaults, and the shared tokens. It uses the document's light theme by default and picks up `.dark`, scoped token overrides and the standard glass opt-in and fallbacks. The font stack prefers JetBrains Mono when the host supplies the font. The app supplies CSS for any additional caller classes.

The build copies the project license, the library's third-party notices and Tailwind's license next to the stylesheet. Carry these files with the stylesheet and resolver bundle when packaging.
