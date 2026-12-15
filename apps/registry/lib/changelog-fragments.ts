import {
  existsSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

import { z } from "zod";

/**
 * Changelog fragments: each change adds one file under `<dir>/changelog.d/`
 * instead of editing the shared `## [Unreleased]` section of
 * `<dir>/CHANGELOG.md`, so parallel PRs never touch the same lines. Readers
 * (the site, the site content archive, the canary tarball) see the fragments
 * rendered into `## [Unreleased]`; a stable release folds them into its
 * `## [x.y.z]` section once and deletes them.
 *
 * A fragment is Markdown with front matter naming its section:
 *
 * ```md
 * ---
 * type: Fixed
 * ---
 * - **Short lead** (#123) - what changed for a consumer.
 * ```
 */

/** Section types in the order a release section lists them (Keep a Changelog, plus Breaking first). */
export const FRAGMENT_TYPES = [
  "Breaking",
  "Changed",
  "Added",
  "Removed",
  "Deprecated",
  "Fixed",
  "Security",
] as const;

export type FragmentType = (typeof FRAGMENT_TYPES)[number];

/**
 * A changelog that takes fragments: its folder from the repository root, the
 * text between two entries, and whether it releases with the web version.
 */
export type ChangelogTarget = {
  readonly directory: string;
  readonly lockstep: boolean;
  readonly separator: string;
};

/**
 * The changelogs that take fragments. The root file puts no blank line
 * between entries and the package files put one, as before fragments. The
 * root and `packages/ui` release together under one web version;
 * `packages/ui-core` has its own version and tag, so a web release leaves its
 * fragments alone.
 */
export const CHANGELOG_TARGETS: readonly ChangelogTarget[] = [
  { directory: ".", lockstep: true, separator: "\n" },
  { directory: "packages/ui", lockstep: true, separator: "\n\n" },
  { directory: "packages/ui-core", lockstep: false, separator: "\n\n" },
];

export type Fragment = {
  readonly body: string;
  readonly fileName: string;
  readonly type: FragmentType;
};

export const FRAGMENT_DIRECTORY = "changelog.d";

/** Explains the format; never a fragment. */
const FRAGMENT_README = "README.md";

const FRAGMENT_NAME = /^[\da-z][\da-z-]*\.md$/;

const UNRELEASED_HEADING = /^## \[Unreleased\][^\n]*\n/m;

const VERSION = /^\d+\.\d+\.\d+$/;

const RELEASE_DATE = /^(?:\d{4}-\d{2}-\d{2}|Unreleased)$/;

const TYPE_LIST = FRAGMENT_TYPES.join(" | ");

const frontMatterSchema = z.strictObject({ type: z.enum(FRAGMENT_TYPES) });

const FIX_HINT =
  "See changelog.d/README.md; `pnpm changelog:preview` shows the rendered section.";

/**
 * The fragment settings of a changelog folder.
 *
 * @param directory - A `CHANGELOG_TARGETS` folder from the repository root.
 * @returns Its entry in `CHANGELOG_TARGETS`.
 * @throws Error when the folder takes no fragments.
 */
export function changelogTarget(directory: string): ChangelogTarget {
  const target = CHANGELOG_TARGETS.find(
    (candidate) => candidate.directory === directory,
  );
  if (!target) {
    const known = CHANGELOG_TARGETS.map((candidate) => candidate.directory);
    throw new Error(
      `${directory} takes no changelog fragments; use one of ${known.join(", ")}.`,
    );
  }
  return target;
}

/**
 * The changelogs one release acts on. A release carries one version, so with
 * no folder it covers the changelogs that share the web version. A folder with
 * its own version takes part when you name it.
 *
 * @param directory - A `CHANGELOG_TARGETS` folder to release on its own.
 * @returns The folders to check or assemble.
 * @throws Error when `directory` takes no fragments.
 */
export function releaseDirectories(directory?: string): readonly string[] {
  if (directory !== undefined) return [changelogTarget(directory).directory];
  return CHANGELOG_TARGETS.filter((target) => target.lockstep).map(
    (target) => target.directory,
  );
}

function inDirectory(directory: string, file: string): string {
  return directory === "." ? file : `${directory}/${file}`;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function frontMatterFields(header: string): Record<string, string> {
  return Object.fromEntries(
    header
      .split("\n")
      .filter((line) => line.trim() !== "")
      .map((line) => {
        const colon = line.indexOf(":");
        return colon === -1
          ? [line.trim(), ""]
          : [line.slice(0, colon).trim(), line.slice(colon + 1).trim()];
      }),
  );
}

function splitFrontMatter(
  fileName: string,
  text: string,
): { readonly body: string; readonly header: string } {
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(
    text.replaceAll("\r\n", "\n"),
  );
  if (!match) {
    throw new Error(
      `${fileName}: start the file with front matter: a "---" line, "type: <${TYPE_LIST}>", and a closing "---" line.`,
    );
  }
  const [, header = "", body = ""] = match;
  return { body: body.replace(/^\s*\n/, "").trimEnd(), header };
}

/**
 * Parses one fragment file.
 *
 * @param fileName - File name inside `changelog.d/`, used in errors.
 * @param text - File contents.
 * @returns The fragment's section type and entry text.
 * @throws Error naming the fix when the name, front matter or entry is wrong.
 */
export function parseFragment(fileName: string, text: string): Fragment {
  if (!FRAGMENT_NAME.test(fileName)) {
    throw new Error(
      `${fileName}: name a fragment <slug>.md in lowercase kebab-case, for example fix-dialog-focus.md.`,
    );
  }
  const { body, header } = splitFrontMatter(fileName, text);
  const fields = frontMatterFields(header);
  const parsed = frontMatterSchema.safeParse(fields);
  if (!parsed.success) {
    throw new Error(
      `${fileName}: front matter must be exactly "type: <${TYPE_LIST}>" (got ${JSON.stringify(fields)}).`,
    );
  }
  if (!body.startsWith("- ")) {
    throw new Error(
      `${fileName}: write the entry as a list item starting with "- ", in the changelog's style.`,
    );
  }
  if (/^#/m.test(body)) {
    throw new Error(
      `${fileName}: no line may start with "#": a heading would split the changelog section (assemble writes the ### headings). Use bold text or a nested list instead.`,
    );
  }
  return { body, fileName, type: parsed.data.type };
}

/**
 * Lists the fragment files of a changelog folder, sorted by name.
 *
 * @param folder - Absolute path of the folder that holds `CHANGELOG.md`.
 * @returns File names; empty when there is no `changelog.d/`.
 */
export function listFragmentFiles(folder: string): readonly string[] {
  const directory = path.join(folder, FRAGMENT_DIRECTORY);
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name !== FRAGMENT_README)
    .map((entry) => entry.name)
    .sort();
}

/**
 * Entries of `changelog.d/` that are neither a file nor the README, such as
 * a subfolder, which no fragment reader would see.
 *
 * @param folder - Absolute path of the folder that holds `CHANGELOG.md`.
 * @returns Entry names, sorted; empty when there is no `changelog.d/`.
 */
export function listStrayEntries(folder: string): readonly string[] {
  const directory = path.join(folder, FRAGMENT_DIRECTORY);
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => !entry.isFile())
    .map((entry) => entry.name)
    .sort();
}

/**
 * Reads and parses every fragment of a changelog folder.
 *
 * @param folder - Absolute path of the folder that holds `CHANGELOG.md`.
 * @returns Fragments sorted by file name.
 * @throws Error on the first invalid fragment.
 */
export function readFragments(folder: string): readonly Fragment[] {
  return listFragmentFiles(folder).map((fileName) =>
    parseFragment(
      fileName,
      readFileSync(path.join(folder, FRAGMENT_DIRECTORY, fileName), "utf8"),
    ),
  );
}

/**
 * Renders fragments as release sections: one `### Type` heading per type, in
 * `FRAGMENT_TYPES` order, entries in file-name order.
 *
 * @param fragments - Parsed fragments, already sorted.
 * @param separator - Text between two entries of one section.
 * @returns The sections, or an empty string when there are no fragments.
 */
export function renderSections(
  fragments: readonly Fragment[],
  separator: string,
): string {
  return FRAGMENT_TYPES.flatMap((type) => {
    const entries = fragments
      .filter((fragment) => fragment.type === type)
      .map((fragment) => fragment.body);
    return entries.length === 0
      ? []
      : [`### ${type}\n\n${entries.join(separator)}`];
  }).join("\n\n");
}

type Bounds = { readonly end: number; readonly start: number };

function unreleasedBounds(changelog: string, name: string): Bounds {
  const heading = UNRELEASED_HEADING.exec(changelog);
  if (!heading) {
    throw new Error(`${name} has no "## [Unreleased]" heading; restore it.`);
  }
  const start = heading.index + heading[0].length;
  const next = /^## /m.exec(changelog.slice(start));
  return { end: next ? start + next.index : changelog.length, start };
}

/**
 * The entries someone typed under `## [Unreleased]` instead of a fragment.
 *
 * @param changelog - Contents of a `CHANGELOG.md`.
 * @param name - File name for errors.
 * @returns The section body without surrounding blank lines.
 */
export function handWrittenUnreleased(changelog: string, name: string): string {
  const { end, start } = unreleasedBounds(changelog, name);
  return changelog.slice(start, end).trim();
}

function insertAfterUnreleased(
  changelog: string,
  name: string,
  block: string,
): string {
  const { end, start } = unreleasedBounds(changelog, name);
  const rest = changelog.slice(end);
  return `${changelog.slice(0, start)}\n${block}${rest === "" ? "\n" : "\n\n"}${rest}`;
}

/**
 * Renders fragments into the empty `## [Unreleased]` section of a changelog.
 *
 * @param changelog - Contents of `CHANGELOG.md`, with an empty `[Unreleased]`.
 * @param fragments - Parsed fragments, sorted.
 * @param target - The changelog's folder and entry spacing.
 * @returns The changelog as readers see it; unchanged when there are no fragments.
 * @throws Error when `[Unreleased]` also has hand-written entries.
 */
export function renderChangelog(
  changelog: string,
  fragments: readonly Fragment[],
  target: ChangelogTarget,
): string {
  if (fragments.length === 0) return changelog;
  const name = inDirectory(target.directory, "CHANGELOG.md");
  if (handWrittenUnreleased(changelog, name) !== "") {
    throw new Error(
      `${name}: [Unreleased] has hand-written entries and fragments. Move the entries into changelog.d/ fragments. ${FIX_HINT}`,
    );
  }
  return insertAfterUnreleased(
    changelog,
    name,
    renderSections(fragments, target.separator),
  );
}

/**
 * Reads a changelog with its fragments rendered into `## [Unreleased]`: the
 * text every reader of the changelog sees.
 *
 * @param repoRoot - Repository root.
 * @param directory - A `CHANGELOG_TARGETS` directory, relative to the root.
 * @returns The rendered changelog.
 */
export function readRenderedChangelog(
  repoRoot: string,
  directory: string,
): string {
  const folder = path.join(repoRoot, directory);
  return renderChangelog(
    readFileSync(path.join(folder, "CHANGELOG.md"), "utf8"),
    readFragments(folder),
    changelogTarget(directory),
  );
}

/**
 * The `## [Unreleased]` section that readers would see.
 *
 * @param repoRoot - Repository root.
 * @param directory - A `CHANGELOG_TARGETS` directory.
 * @returns The heading and its rendered sections.
 */
export function previewUnreleased(repoRoot: string, directory: string): string {
  const sections = renderSections(
    readFragments(path.join(repoRoot, directory)),
    changelogTarget(directory).separator,
  );
  return sections === ""
    ? "## [Unreleased]\n"
    : `## [Unreleased]\n\n${sections}\n`;
}

function unreleasedProblems(folder: string, directory: string): string[] {
  const name = inDirectory(directory, "CHANGELOG.md");
  try {
    const changelog = readFileSync(path.join(folder, "CHANGELOG.md"), "utf8");
    return handWrittenUnreleased(changelog, name) === ""
      ? []
      : [
          `${name}: keep "## [Unreleased]" empty. Move each entry into its own ${inDirectory(directory, FRAGMENT_DIRECTORY)}/<slug>.md with "type:" front matter. ${FIX_HINT}`,
        ];
  } catch (error) {
    return [messageOf(error)];
  }
}

function fragmentProblems(
  folder: string,
  directory: string,
  files: readonly string[],
): string[] {
  return files.flatMap((fileName) => {
    try {
      parseFragment(
        fileName,
        readFileSync(path.join(folder, FRAGMENT_DIRECTORY, fileName), "utf8"),
      );
      return [];
    } catch (error) {
      return [
        `${inDirectory(directory, FRAGMENT_DIRECTORY)}/${messageOf(error)} ${FIX_HINT}`,
      ];
    }
  });
}

/**
 * Problems a PR must fix before merging: hand-written `[Unreleased]` entries
 * and invalid fragments. Each message names the fix.
 *
 * @param repoRoot - Repository root.
 * @param directory - A `CHANGELOG_TARGETS` directory.
 * @param options - `release: true` also fails while fragments remain, for the
 *   stable release, whose notes must already hold them.
 * @returns Messages; empty when the changelog is fine.
 */
export function checkChangelog(
  repoRoot: string,
  directory: string,
  options: { readonly release?: boolean } = {},
): readonly string[] {
  const folder = path.join(repoRoot, directory);
  const files = listFragmentFiles(folder);
  const assemble = releaseDirectories().includes(directory)
    ? "pnpm changelog:assemble <x.y.z>"
    : `pnpm changelog:assemble <x.y.z> ${directory}`;
  const leftover =
    options.release === true && files.length > 0
      ? [
          `${inDirectory(directory, FRAGMENT_DIRECTORY)} still holds ${String(files.length)} fragment(s). Run \`${assemble}\` in the release PR so the release notes include them.`,
        ]
      : [];
  const fragmentFolder = inDirectory(directory, FRAGMENT_DIRECTORY);
  const strays = listStrayEntries(folder).map(
    (name) =>
      `${fragmentFolder}/${name} is not a fragment file: move each fragment to ${fragmentFolder}/<slug>.md, with no subfolders.`,
  );
  return [
    ...unreleasedProblems(folder, directory),
    ...strays,
    ...fragmentProblems(folder, directory, files),
    ...leftover,
  ];
}

function assertRelease(release: {
  readonly date: string;
  readonly version: string;
}): void {
  if (!VERSION.test(release.version)) {
    throw new Error(`Version must be x.y.z, got "${release.version}".`);
  }
  if (!RELEASE_DATE.test(release.date)) {
    throw new Error(
      `Date must be YYYY-MM-DD or Unreleased, got "${release.date}".`,
    );
  }
}

/**
 * Folds every fragment of a changelog into a new `## [version] - date`
 * section under the empty `## [Unreleased]`, one heading per type, then
 * deletes the fragment files.
 *
 * @param repoRoot - Repository root.
 * @param directory - A `CHANGELOG_TARGETS` directory.
 * @param release - `version` (x.y.z) and `date` (YYYY-MM-DD, or `Unreleased` for a cut that the tag PR dates).
 * @returns The number of fragments it folded in; 0 leaves the files untouched.
 */
export function assembleChangelog(
  repoRoot: string,
  directory: string,
  release: { readonly date: string; readonly version: string },
): number {
  assertRelease(release);
  const target = changelogTarget(directory);
  const folder = path.join(repoRoot, directory);
  const fragments = readFragments(folder);
  if (fragments.length === 0) return 0;
  const changelogPath = path.join(folder, "CHANGELOG.md");
  const changelog = readFileSync(changelogPath, "utf8");
  const name = inDirectory(directory, "CHANGELOG.md");
  if (handWrittenUnreleased(changelog, name) !== "") {
    throw new Error(
      `${name}: move the [Unreleased] entries into fragments first.`,
    );
  }
  if (changelog.includes(`\n## [${release.version}]`)) {
    throw new Error(
      `${name} already has a ## [${release.version}] section. Remove it, or add these entries to it by hand.`,
    );
  }
  const block = `## [${release.version}] - ${release.date}\n\n${renderSections(fragments, target.separator)}`;
  writeFileSync(changelogPath, insertAfterUnreleased(changelog, name, block));
  fragments.forEach((fragment) => {
    rmSync(path.join(folder, FRAGMENT_DIRECTORY, fragment.fileName));
  });
  return fragments.length;
}
