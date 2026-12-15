import assert from "node:assert/strict";

import type { Browser } from "playwright";

/** A native button autofocuses only when it has the attribute as it enters the document, so each order gets a fresh page. */
export async function checkWCAutofocus(browser: Browser, url: string) {
  const results: Record<string, unknown> = {};
  for (const order of ["defined-first", "defined-after"] as const) {
    const page = await browser.newPage();
    try {
      await page.goto(url);
      await page.addScriptTag({ content: "globalThis.__name = (value) => value;" });
      results[order] = await page.evaluate(async (order) => {
        const registrations = Reflect.get(window, "wcRegistrations");
        const frames = () => new Promise<void>((resolve) => {
          requestAnimationFrame(() => { requestAnimationFrame(() => { resolve(); }); });
        });
        const main = document.querySelector("main")!;
        if (order === "defined-first") registrations.defineButton();
        main.innerHTML = '<vllnt-button id="first" autofocus>Go</vllnt-button><vllnt-button id="second">Stay</vllnt-button>';
        if (order === "defined-after") registrations.defineButton();
        await frames();
        const first = Reflect.get(document.getElementById("first")!, "root");
        const second = Reflect.get(document.getElementById("second")!, "root");
        return {
          focused: document.activeElement === first,
          root: first?.localName,
          mirrored: first?.hasAttribute("autofocus"),
          otherFocused: document.activeElement === second,
        };
      }, order);
    } finally {
      await page.close();
    }
  }
  const focused = { focused: true, root: "button", mirrored: true, otherFocused: false };
  assert.deepEqual(results, { "defined-first": focused, "defined-after": focused },
    "[autofocus] The inner button must take focus from the host's autofocus attribute in both orders");
  console.log("WC autofocus focuses the inner button whether the element is defined before or after it exists");
}
