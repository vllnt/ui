import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/**
 * A path the middleware matcher skips (`/MIGRATION.md`, `/mcp/themes`) reaches
 * `app/[locale]` with its first segment as the locale. A page that allows
 * dynamic params renders that unknown locale on demand, and a production build
 * answered 500 (#932). With `dynamicParams = false` the page answers 404 for any
 * locale outside the layout's `generateStaticParams`.
 *
 * The flag goes on each page, not on the layout: Next applies a `false` from any
 * segment to the whole route, which would turn the platform variant route below
 * into a 404 for every slug.
 */

const LOCALE_DIR = path.join(process.cwd(), "app", "[locale]");

/** Prerenders no slug and renders each variant on its first request, by design. */
const KEEPS_DYNAMIC_PARAMS = new Set([
  path.join("p", "[platform]", "components", "[slug]", "page.tsx"),
]);

function pageFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return pageFiles(entryPath);
    return entry.name === "page.tsx" ? [entryPath] : [];
  });
}

const pages = pageFiles(LOCALE_DIR).map((file) =>
  path.relative(LOCALE_DIR, file),
);

describe("pages under app/[locale]", () => {
  it("finds the pages", () => {
    expect(pages.length).toBeGreaterThan(20);
  });

  it.each(pages.filter((page) => !KEEPS_DYNAMIC_PARAMS.has(page)))(
    "%s takes only the known locales (dynamicParams = false)",
    (page) => {
      const source = readFileSync(path.join(LOCALE_DIR, page), "utf8");

      expect(source).toMatch(/^export const dynamicParams = false;$/m);
    },
  );

  it("the layout leaves dynamicParams to each page", () => {
    const layout = readFileSync(path.join(LOCALE_DIR, "layout.tsx"), "utf8");

    expect(layout).not.toMatch(/dynamicParams/);
  });
});
