import { renderToString } from "react-dom/server";

import { ThemePresetProvider } from "./theme-preset-provider";

// Record changes in the fresh document. A live DOM read after first paint
// can return a preset that arrived late.
const PAINT_PROBE = `
const themeObserver = new MutationObserver(() => {
  performance.mark("theme-preset-change", {
    detail: document.documentElement.getAttribute("data-theme"),
  });
});
themeObserver.observe(document.documentElement, { attributeFilter: ["data-theme"] });

const paintObserver = new PerformanceObserver(() => {
  themeObserver.disconnect();
  paintObserver.disconnect();
});
paintObserver.observe({ type: "paint" });
`;

export function ThemePresetDocument(): React.ReactElement {
  const body = renderToString(
    <ThemePresetProvider>
      <h1>Preset preview</h1>
    </ThemePresetProvider>,
  );

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Preset preview</title><script>${PAINT_PROBE}</script></head><body>${body}</body></html>`;
  // CT renders this fixture with ordinary React JSX in the browser. The test
  // serves the resulting markup in a new document so the inline script runs.
  return <template data-visit-html={html} />;
}
