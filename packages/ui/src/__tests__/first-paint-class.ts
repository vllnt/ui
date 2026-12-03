import type { ReactElement } from "react";
import { renderToString } from "react-dom/server";

import { runInlineScript } from "./run-inline-script";

const LIGHT_SYSTEM = { matchMedia: () => ({ matches: false }) };

/**
 * The `html` class a visitor sees before any React code runs: every script in
 * the server HTML of `element`, run in document order against the test page,
 * the way a browser runs them while it parses. The system theme is light.
 *
 * @param element - The tree the server renders.
 * @returns the class of `<html>` after the last script.
 */
export function firstPaintClass(element: ReactElement): string {
  const template = document.createElement("template");
  template.innerHTML = renderToString(element);
  [...template.content.querySelectorAll("script")].forEach((script) => {
    runInlineScript(script.textContent ?? "", {
      document,
      localStorage,
      window: LIGHT_SYSTEM,
    });
  });
  return document.documentElement.className;
}
