import { vi } from "vitest";

/**
 * A `data` object that tries to set more than `data-*` attributes: a new
 * `href`, handlers, a style and raw HTML. TypeScript lets it through a
 * `ShellLinkData` parameter, since it checks the keys that match the `data-`
 * pattern and no others, as an untyped caller would send it.
 */
export const HOSTILE_LINK_DATA = {
  dangerouslySetInnerHTML: Object.fromEntries([["__html", "<b>injected</b>"]]),
  "data-to": "kept",
  href: "https://evil.example",
  onClick: vi.fn(),
  ref: vi.fn(),
  style: "color: red",
};
