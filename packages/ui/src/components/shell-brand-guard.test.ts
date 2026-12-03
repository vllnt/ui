import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * The site shell is generic: it holds no brand, site list, URL, copy or footer
 * column of any site. Everything site-specific comes in through props, so a
 * site that is not the library's own can use the shell as it stands.
 *
 * This guard reads every file of every shell part (source, stories, mdx,
 * tests) and fails on the library's own brand name in any case, which also
 * covers its domain and a `vllnt-` prefix on a cookie name, a data key or a
 * class. One spelling passes: `@vllnt/ui`, the import path of the package
 * itself (mdx Import sections).
 *
 * The guard finds parts by name, so it covers a new one the day it lands: a
 * folder named `site-*` or `shell-*` under `components/<level>/`, the two parts
 * that carry no prefix (`skip-link`, `theme-bar`), and every `lib/shell-*`
 * file. `scripts/shell-parts.test.mjs` keeps the generator's list of folders
 * equal to the ones the guard finds.
 */
const SRC = join(__dirname, "..");
const COMPONENTS = join(SRC, "components");
const LIB = join(SRC, "lib");

const SHELL_DIR = /^(?:site-|shell-|skip-link$|theme-bar$)/;

const PACKAGE_PATH = /@vllnt\/ui\b/g;

/** The brand spellings left in `source` after the package path comes out. */
function findBrandHits(source: string): string[] {
  return source
    .replaceAll(PACKAGE_PATH, "")
    .split("\n")
    .flatMap((line, index) =>
      /vllnt/i.test(line) ? [`line ${index + 1}: ${line.trim()}`] : [],
    );
}

function listFiles(path: string): string[] {
  const stats = statSync(path);
  if (!stats.isDirectory()) return [path];
  return readdirSync(path).flatMap((entry) => listFiles(join(path, entry)));
}

const shellPaths = [
  ...readdirSync(COMPONENTS, { withFileTypes: true })
    .filter((level) => level.isDirectory())
    .flatMap((level) =>
      readdirSync(join(COMPONENTS, level.name), { withFileTypes: true })
        .filter((part) => part.isDirectory() && SHELL_DIR.test(part.name))
        .map((part) => join(COMPONENTS, level.name, part.name)),
    ),
  ...readdirSync(LIB)
    .filter((name) => name.startsWith("shell-"))
    .map((name) => join(LIB, name)),
];

const shellFiles = shellPaths.flatMap((path) => listFiles(path));

describe("findBrandHits", () => {
  it.each([
    ["the brand name", 'const brand = "vllnt";'],
    ["the brand name in capitals", "VLLNT network"],
    ["a mixed-case brand name", "Vllnt"],
    ["the domain", 'href: "https://vllnt.com"'],
    ["a sub-domain", 'href: "https://ui.vllnt.com/r/x.json"'],
    ["a scoped name other than the package", "@vllnt/other"],
    ["a brand-prefixed cookie name", 'name: "vllnt-theme"'],
    ["a brand-prefixed data key", '"data-vllnt-to": site.id'],
    ["a brand-prefixed class", 'className="vllnt-glass"'],
  ])("flags %s", (_name, source) => {
    expect(findBrandHits(source)).not.toHaveLength(0);
  });

  it.each([
    ["the package import path", "import { SiteShell } from '@vllnt/ui'"],
    ["neutral sample data", 'brand="Acme" href="https://example.com"'],
  ])("allows %s", (_name, source) => {
    expect(findBrandHits(source)).toEqual([]);
  });

  it("reports the line of a hit", () => {
    expect(findBrandHits("a\nb\nconst x = 'vllnt'\n")).toEqual([
      "line 3: const x = 'vllnt'",
    ]);
  });
});

describe("site shell parts are generic", () => {
  it("reads the files of every shell part", () => {
    expect(shellFiles.length).toBeGreaterThan(30);
    expect(
      shellFiles.some((file) => file.endsWith("site-header/site-header.tsx")),
    ).toBe(true);
    expect(
      shellFiles.some((file) => file.endsWith("lib/shell-material.ts")),
    ).toBe(true);
  });

  it.each(shellFiles.map((file) => [relative(SRC, file), file]))(
    "%s holds no brand, domain or site data",
    (_name, file) => {
      expect(findBrandHits(readFileSync(file, "utf8"))).toEqual([]);
    },
  );
});
