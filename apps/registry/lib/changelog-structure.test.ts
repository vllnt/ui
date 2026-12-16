import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  checkChangelog,
  readRenderedChangelog,
} from "@/lib/changelog-fragments";

/**
 * Guards the changelog structure other code reads.
 *
 * The root `CHANGELOG.md` feeds the site (`lib/changelog.ts`: /changelog,
 * /releases, the feeds), the release job (the awk in `publish.yml`) and the
 * component-count test. `packages/ui/CHANGELOG.md` ships in the npm tarball. The
 * two must name the same breaking changes. New changes go in `changelog.d/`
 * fragments, which readers see rendered under `## [Unreleased]`; the
 * committed `## [Unreleased]` stays empty. A cut names the
 * release `## [x.y.z] - Unreleased` until its tag, and the release PR puts the
 * date there. The release job reads the `## [x.y.z]` section of the package
 * version, so that section has to exist before the tag.
 */

const SECTION_ORDER = [
  "Breaking",
  "Changed",
  "Added",
  "Removed",
  "Deprecated",
  "Fixed",
];

const repoRoot = path.join(process.cwd(), "..", "..");

const DIRECTORIES = {
  core: "packages/ui-core",
  package: "packages/ui",
  root: ".",
} as const;

type FileKey = keyof typeof DIRECTORIES;

const FILE_KEYS: readonly FileKey[] = ["root", "package"];

const FRAGMENT_KEYS: readonly FileKey[] = ["root", "package", "core"];

/** The changelog as readers see it: fragments rendered into `[Unreleased]`. */
function rendered(file: FileKey): string {
  return readRenderedChangelog(repoRoot, DIRECTORIES[file]);
}

function entryBlocks(file: FileKey): readonly string[] {
  return rendered(file)
    .split(/^(?=## \[)/m)
    .filter((block) => block.startsWith("## ["));
}

function sectionTitles(block: string): readonly string[] {
  return [...block.matchAll(/^### (.+)$/gm)].map((match) => match[1] ?? "");
}

function packageVersion(): string {
  const manifest = JSON.parse(
    readFileSync(path.join(repoRoot, "packages", "ui", "package.json"), "utf8"),
  ) as { version: string };
  return manifest.version;
}

/** The lines the `awk` in `publish.yml` keeps: under `## [version]`, up to the next `## `. */
function releaseNotes(file: FileKey, version: string): string {
  const block = entryBlocks(file).find((entry) =>
    entry.startsWith(`## [${version}]`),
  );
  return (block ?? "").split("\n").slice(1).join("\n").trim();
}

/** The version of the newest `## [x.y.z]` entry; `## [Unreleased]` has none. */
function newestReleasedVersion(file: FileKey): string | undefined {
  return entryBlocks(file)
    .map((block) => /^## \[(\d+\.\d+\.\d+)\]/.exec(block)?.[1])
    .find((version) => version !== undefined);
}

/** The numeric parts of an x.y.z version. */
function versionParts(version: string): readonly number[] {
  return version.split(".").map(Number);
}

/** Whether `version` is newer than `base`, comparing x.y.z numerically. */
function isAhead(version: string, base: string): boolean {
  const baseParts = versionParts(base);
  const difference = versionParts(version)
    .map((part, index) => part - (baseParts[index] ?? 0))
    .find((step) => step !== 0);
  return (difference ?? 0) > 0;
}

function breakingSection(block: string): string | undefined {
  return block
    .split(/^(?=### )/m)
    .find((part) => part.startsWith("### Breaking"));
}

function newestBlockWithBreaking(file: FileKey): string {
  const block = entryBlocks(file).find((entry) => breakingSection(entry));
  expect(
    block,
    `${file} changelog has no entry with a Breaking section`,
  ).toBeDefined();
  return block ?? "";
}

function breakingBullets(block: string): readonly string[] {
  const section = breakingSection(block) ?? "";
  return section.split("\n").filter((line) => line.trim().startsWith("- "));
}

function breakingLeads(file: FileKey): readonly (string | undefined)[] {
  return breakingBullets(newestBlockWithBreaking(file)).map(
    (line) => /^- \*\*(.+?)\*\*/.exec(line.trim())?.[1],
  );
}

describe("changelog structure", () => {
  it.each(FILE_KEYS)(
    "%s: the newest entry with changes lists its sections in Keep a Changelog order",
    (file) => {
      const newest = entryBlocks(file).find(
        (block) => sectionTitles(block).length > 0,
      );
      const titles = sectionTitles(newest ?? "");
      const positions = titles.map((title) => SECTION_ORDER.indexOf(title));

      expect(titles.length).toBeGreaterThan(0);
      expect(positions).not.toContain(-1);
      expect(positions).toEqual([...positions].sort((a, b) => a - b));
      expect(new Set(positions).size).toBe(positions.length);
    },
  );

  it.each(FILE_KEYS)(
    "%s: the package version has the section the release job reads, or leads the last release under [Unreleased]",
    (file) => {
      const version = packageVersion();
      const released = newestReleasedVersion(file);
      const readyToRelease = releaseNotes(file, version).includes("### ");
      const openCycle =
        entryBlocks(file)[0]?.startsWith("## [Unreleased]") === true &&
        released !== undefined &&
        isAhead(version, released);

      expect(
        readyToRelease || openCycle,
        `${file} changelog: no populated ## [${version}] section, and ${version} does not lead ${released ?? "any release"} under ## [Unreleased]`,
      ).toBe(true);
    },
  );

  it("root: the newest breaking entry links the migration guide by absolute URL", () => {
    const block = newestBlockWithBreaking("root");

    expect(block).toMatch(
      /\[migration guide\]\(https:\/\/[^)]*MIGRATION\.md\)/i,
    );
  });

  it("package: the newest breaking entry links the shipped MIGRATION.md", () => {
    const block = newestBlockWithBreaking("package");

    expect(block).toContain("](./MIGRATION.md)");
  });

  it("both changelogs name the same breaking changes", () => {
    expect(breakingLeads("root")).toEqual(breakingLeads("package"));
    expect(breakingLeads("root")).not.toContain(undefined);
  });

  it("the first component-count line in the root file carries its delta", () => {
    const changelog = rendered("root");
    const line = /total component count:[^\n]*/i.exec(changelog)?.[0];

    expect(line).toMatch(/\*\*\d+\*\*\s*\(up from\s*\d+\)/i);
  });

  it.each(FRAGMENT_KEYS)(
    "%s: [Unreleased] is written only by changelog.d/ fragments, and each fragment is valid",
    (file) => {
      expect(checkChangelog(repoRoot, DIRECTORIES[file])).toEqual([]);
    },
  );

  it("core: the 0.1.0 notes sit in one section, Breaking first, in Keep a Changelog order", () => {
    const sections = entryBlocks("core").filter((block) =>
      block.startsWith("## [0.1.0]"),
    );
    const titles = sectionTitles(sections[0] ?? "");
    const positions = titles.map((title) => SECTION_ORDER.indexOf(title));

    expect(sections).toHaveLength(1);
    expect(titles[0]).toBe("Breaking");
    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(new Set(positions).size).toBe(positions.length);
  });
});
