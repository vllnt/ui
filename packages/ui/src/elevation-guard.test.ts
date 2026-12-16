import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { describe, expect, it } from "vitest";

/*
 * SPATIAL.md §4.1 deprecates `elevation.*` (docs/foundations): the web reads
 * `shadow.*` instead. Nothing in packages/ui (source, themes, preset, styles)
 * may read it again. The scan skips docs (.md, .mdx) and comments: prose.
 */

const PACKAGE_ROOT = join(import.meta.dirname, "..");
const ROOTS = ["src", "themes", "styles.css", "tailwind.config.ts"];
const SCANNED = /\.(?:tsx?|css|m?js|json)$/;
const TESTS = /\.test\.tsx?$|\.test-d\.tsx?$/;

function listFiles(path: string): string[] {
  if (statSync(path).isDirectory()) {
    return readdirSync(path).flatMap((entry) => listFiles(join(path, entry)));
  }
  return SCANNED.test(path) && !TESTS.test(path) ? [path] : [];
}

/** Source without comments; a `//` right after `:` (a URL) stays. */
function code(source: string): string {
  return source
    .replaceAll(/\/\*[\s\S]*?\*\//g, "")
    .replaceAll(/(^|[^:"'`\\])\/\/.*$/gm, "$1");
}

/**
 * A read of the old scale: the CSS variable, a token path (`elevation.sm`), a
 * property read (`designTokens.elevation`, `tokens["elevation"]`), a
 * destructuring (`const { elevation } = designTokens`) or a Tailwind class
 * built on it.
 */
const ELEVATION_READ =
  /--elevation\b|\belevation\s*\.\s*(?:none|sm|md|lg)\b|\.elevation\b|\[\s*["'`]elevation["'`]\s*\]|\b(?:shadow|drop-shadow)-elevation\b|\{[^{}]*\belevation\b[^{}]*\}\s*=[^=>]/;

describe("deprecated elevation scale", () => {
  it("finds a read of the old scale and ignores the word in prose", () => {
    const reads = [
      "box-shadow: var(--elevation-md);",
      'tokens["elevation"]',
      "designTokens.elevation.sm",
      'className="shadow-elevation"',
      "const { elevation } = designTokens;",
      "const { shadow, elevation: old } = tokens;",
    ];
    expect(reads.filter((source) => !ELEVATION_READ.test(source))).toEqual([]);
    expect(ELEVATION_READ.test("elevation profile, playback controls")).toBe(
      false,
    );
  });

  it("is read nowhere in packages/ui", () => {
    const offenders = ROOTS.flatMap((root) =>
      listFiles(join(PACKAGE_ROOT, root)),
    )
      .filter((path) => ELEVATION_READ.test(code(readFileSync(path, "utf8"))))
      .map((path) => relative(PACKAGE_ROOT, path).split(sep).join("/"));
    expect(
      offenders,
      "elevation.* is deprecated (SPATIAL.md §4.1). Read shadow.raised in place of elevation.sm, and shadow.overlay in place of elevation.md and elevation.lg (the Tailwind shadow-* classes already do).",
    ).toEqual([]);
  });
});
