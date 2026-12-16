import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { z } from "zod";

import {
  changelogTarget,
  readFragments,
  renderChangelog,
} from "./changelog-fragments";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://ui.vllnt.com";
const GITHUB_REPO_URL = "https://github.com/vllnt/ui";
const GITHUB_RELEASES_API = "https://api.github.com/repos/vllnt/ui/releases";
const GITHUB_HEADERS = new Headers([["Accept", "application/vnd.github+json"]]);
/**
 * The changelogs link `./MIGRATION.md`, which sits next to them on GitHub and
 * in the npm tarball. On the site that resolves to `/MIGRATION.md`, which does
 * not exist, so the site links the guide on GitHub (#932).
 */
const MIGRATION_GUIDE_URL = `${GITHUB_REPO_URL}/blob/main/packages/ui/MIGRATION.md`;

export type ChangelogTypeFilter = "all" | "breaking" | "feat" | "fix";

export type ChangelogFilters = {
  readonly from?: string;
  readonly to?: string;
  readonly type: ChangelogTypeFilter;
};

export type ChangelogSection = {
  readonly body: string;
  readonly title: string;
  readonly type: ChangelogTypeFilter;
};

export type ChangelogEntry = {
  readonly anchor: string;
  readonly date?: string;
  readonly sections: readonly ChangelogSection[];
  readonly title: string;
  readonly version: string;
};

export type ReleaseRecord = {
  readonly anchor: string;
  readonly breakingChanges: number;
  readonly componentDelta?: number;
  readonly date?: string;
  readonly migrationUrl?: string;
  readonly notes: string;
  readonly summary: string;
  readonly title: string;
  readonly url: string;
  readonly version: string;
};

type Heading = {
  readonly date?: string;
  readonly title: string;
  readonly version: string;
};

const githubReleasesSchema = z.array(z.record(z.string(), z.unknown()));
const urlSchema = z.url();

function normalizeVersion(version: string): string {
  return version.replace(/^v/i, "");
}

export function versionToAnchor(version: string): string {
  const normalized = version.trim().toLowerCase().replace(/^v/, "");
  if (normalized === "unreleased") {
    return "unreleased";
  }
  return `v${normalized.replaceAll(".", "-").replaceAll(/[^\da-z-]/g, "-")}`;
}

function sectionTypeFromTitle(title: string): ChangelogTypeFilter {
  const lower = title.toLowerCase();
  if (lower.includes("breaking")) return "breaking";
  if (lower.includes("fix")) return "fix";
  if (lower.includes("added") || lower.includes("feature")) return "feat";
  return "all";
}

function isWithinDateRange(
  entry: ChangelogEntry,
  from?: string,
  to?: string,
): boolean {
  if (!entry.date) return true;
  if (from && entry.date < from) return false;
  if (to && entry.date > to) return false;
  return true;
}

function extractSummary(notes: string): string {
  const firstBullet = notes
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line.startsWith("- "));
  if (firstBullet) {
    return firstBullet.replace(/^-+\s*/, "").replaceAll(/[*_`]/g, "");
  }
  return (
    notes
      .split(/\n{2,}/)
      .map((paragraph) => paragraph.trim().replaceAll(/\s+/g, " "))
      .find(
        (paragraph) => paragraph.length > 0 && !paragraph.startsWith("###"),
      ) ?? "Release notes are available in the changelog."
  );
}

function countBreakingChangesFromNotes(notes: string): number {
  const count = notes
    .split(/\n(?=###\s)/)
    .filter((section) => /^###\s+.*breaking/i.test(section))
    .flatMap((section) =>
      section.split("\n").filter((line) => line.trim().startsWith("- ")),
    ).length;
  if (count > 0) return count;
  return /breaking/i.test(notes) ? 1 : 0;
}

function countBreakingChanges(entry: ChangelogEntry): number {
  return entry.sections
    .filter((section) => section.type === "breaking")
    .reduce((count, section) => {
      const bullets = section.body
        .split("\n")
        .filter((line) => line.trim().startsWith("- "));
      return count + Math.max(1, bullets.length);
    }, 0);
}

function extractComponentDelta(notes: string): number | undefined {
  const match =
    /total component count:\s*\*\*(\d+)\*\*\s*\(up from\s*(\d+)\)/i.exec(notes);
  if (!match) return undefined;
  return Number(match[1]) - Number(match[2]);
}

function extractMigrationUrl(notes: string): string | undefined {
  return /\[migration(?: guide)?]\(([^)]+)\)/i.exec(notes)?.[1];
}

/**
 * Where the changelog may sit: [repository root, changelog folder]. The root
 * file comes first; the Docker image does not copy it, so the site falls
 * back to the package changelog there.
 */
function changelogCandidates(): readonly (readonly [string, string])[] {
  const roots = [process.cwd(), path.join(process.cwd(), "..", "..")];
  return [".", "packages/ui"].flatMap((directory) =>
    roots.map((root) => [root, directory] as const),
  );
}

/** The changelog with its `changelog.d/` fragments rendered into `[Unreleased]`. */
async function readChangelog(): Promise<string> {
  const found = changelogCandidates().find(([root, directory]) =>
    existsSync(path.join(root, directory, "CHANGELOG.md")),
  );
  if (!found) return "";
  const [root, directory] = found;
  const folder = path.join(root, directory);
  const changelog = renderChangelog(
    await readFile(path.join(folder, "CHANGELOG.md"), "utf8"),
    readFragments(folder),
    changelogTarget(directory),
  );

  return changelog.replaceAll(
    /]\(\.\/MIGRATION\.md(#[^\s)]*)?\)/g,
    `](${MIGRATION_GUIDE_URL}$1)`,
  );
}

function parseHeading(line: string): Heading | undefined {
  const match =
    /^##\s+\[?([^\n\]]+)]?(?:\s+-\s+(\d{4}-\d{2}-\d{2}|\d{4}-\d{2}))?/.exec(
      line,
    );
  if (!match) return undefined;
  const rawVersion = match[1];
  if (!rawVersion) return undefined;
  const version = rawVersion.replace(/\s+-\s+repo-wide$/i, "").trim();
  const date = match[2];
  return { date, title: date ? `${version} - ${date}` : version, version };
}

function parseSection(lines: readonly string[]): ChangelogSection | undefined {
  const [heading, ...bodyLines] = lines;
  const body = bodyLines.join("\n").trim();
  if (!heading || !body) return undefined;
  const title = heading.replace(/^###\s+/, "").trim();
  return { body, title, type: sectionTypeFromTitle(title) };
}

function appendSectionBlock(
  blocks: readonly (readonly string[])[],
  line: string,
): readonly (readonly string[])[] {
  if (line.startsWith("### ")) return [...blocks, [line]];
  const last = blocks.at(-1);
  if (!last) return blocks;
  return [...blocks.slice(0, -1), [...last, line]];
}

function parseSections(lines: readonly string[]): readonly ChangelogSection[] {
  return lines
    .reduce(appendSectionBlock, [])
    .map(parseSection)
    .filter((section): section is ChangelogSection => section !== undefined);
}

function parseEntry(block: readonly string[]): ChangelogEntry | undefined {
  const [heading, ...lines] = block;
  const parsedHeading = heading ? parseHeading(heading) : undefined;
  if (!parsedHeading) return undefined;
  const sections = parseSections(lines);
  return {
    anchor: versionToAnchor(parsedHeading.version),
    date: parsedHeading.date,
    sections,
    title: parsedHeading.title,
    version: parsedHeading.version,
  };
}

function appendEntryBlock(
  blocks: readonly (readonly string[])[],
  line: string,
): readonly (readonly string[])[] {
  if (line.startsWith("## ")) return [...blocks, [line]];
  const last = blocks.at(-1);
  if (!last) return blocks;
  return [...blocks.slice(0, -1), [...last, line]];
}

async function parseChangelogEntries(): Promise<readonly ChangelogEntry[]> {
  const changelog = await readChangelog();
  return changelog
    .split("\n")
    .reduce(appendEntryBlock, [])
    .map(parseEntry)
    .filter((entry): entry is ChangelogEntry => entry !== undefined)
    .filter((entry) => entry.sections.length > 0);
}

function filterEntry(
  entry: ChangelogEntry,
  filters: ChangelogFilters,
): ChangelogEntry | undefined {
  if (!isWithinDateRange(entry, filters.from, filters.to)) return undefined;
  if (filters.type === "all") return entry;
  const sections = entry.sections.filter(
    (section) => section.type === filters.type,
  );
  return sections.length > 0 ? { ...entry, sections } : undefined;
}

export async function getChangelogEntries(
  filters?: ChangelogFilters,
): Promise<readonly ChangelogEntry[]> {
  const entries = await parseChangelogEntries();
  const normalizedFilters = filters ?? { type: "all" };
  return entries
    .map((entry) => filterEntry(entry, normalizedFilters))
    .filter((entry): entry is ChangelogEntry => entry !== undefined);
}

function entryToReleaseRecord(entry: ChangelogEntry): ReleaseRecord {
  const notes = entry.sections
    .map((section) => `### ${section.title}\n\n${section.body}`)
    .join("\n\n");
  const isUnreleased = entry.version === "Unreleased";
  const version = isUnreleased ? "Unreleased" : entry.version;
  const anchor = versionToAnchor(version);

  return {
    anchor,
    breakingChanges: countBreakingChanges(entry),
    componentDelta: extractComponentDelta(notes),
    date: entry.date,
    migrationUrl: extractMigrationUrl(notes),
    notes,
    summary: extractSummary(notes),
    title: isUnreleased ? "Unreleased" : `v${normalizeVersion(version)}`,
    url: isUnreleased
      ? `${GITHUB_REPO_URL}/blob/main/CHANGELOG.md#unreleased`
      : `${GITHUB_REPO_URL}/releases/tag/v${normalizeVersion(version)}`,
    version,
  };
}

async function getLocalReleaseRecords(): Promise<readonly ReleaseRecord[]> {
  const entries = await parseChangelogEntries();
  return entries.map(entryToReleaseRecord);
}

function stringField(
  record: Readonly<Record<string, unknown>>,
  key: string,
): string | undefined {
  const value = record[key];
  return typeof value === "string" ? value : undefined;
}

function githubRecordToReleaseRecord(
  record: Readonly<Record<string, unknown>>,
): ReleaseRecord | undefined {
  const version = stringField(record, "tag_name");
  const url = stringField(record, "html_url");
  const notes = stringField(record, "body") ?? "";
  if (!version || !url || !urlSchema.safeParse(url).success) return undefined;

  return {
    anchor: versionToAnchor(version),
    breakingChanges: countBreakingChangesFromNotes(notes),
    componentDelta: extractComponentDelta(notes),
    date: stringField(record, "published_at")?.slice(0, 10),
    migrationUrl: extractMigrationUrl(notes),
    notes: notes || "Release notes are available on GitHub.",
    summary: extractSummary(notes),
    title: stringField(record, "name") ?? version,
    url,
    version,
  };
}

async function fetchGithubReleaseData(): Promise<readonly ReleaseRecord[]> {
  const response = await fetch(GITHUB_RELEASES_API, {
    headers: GITHUB_HEADERS,
    next: { revalidate: 3600 },
  });
  if (!response.ok) return [];

  const parsed = githubReleasesSchema.safeParse(await response.json());
  if (!parsed.success) return [];
  return parsed.data
    .map(githubRecordToReleaseRecord)
    .filter((release): release is ReleaseRecord => release !== undefined);
}

async function getGithubReleaseRecords(): Promise<readonly ReleaseRecord[]> {
  return fetchGithubReleaseData().catch(() => []);
}

function mergeLocalRelease(
  localRelease: ReleaseRecord,
  githubByVersion: ReadonlyMap<string, ReleaseRecord>,
): ReleaseRecord {
  const version = normalizeVersion(localRelease.version);
  const githubRelease = githubByVersion.get(version);
  if (!githubRelease) return localRelease;
  return {
    ...localRelease,
    date: githubRelease.date ?? localRelease.date,
    title: githubRelease.title,
    url: githubRelease.url,
  };
}

function githubOnlyReleases(
  githubReleases: readonly ReleaseRecord[],
  localReleases: readonly ReleaseRecord[],
): readonly ReleaseRecord[] {
  const localVersions = new Set(
    localReleases.map((release) => normalizeVersion(release.version)),
  );
  return githubReleases.filter(
    (release) => !localVersions.has(normalizeVersion(release.version)),
  );
}

export async function getReleaseRecords(): Promise<readonly ReleaseRecord[]> {
  const [localReleases, githubReleases] = await Promise.all([
    getLocalReleaseRecords(),
    getGithubReleaseRecords(),
  ]);

  if (githubReleases.length === 0) return localReleases;
  const githubByVersion = new Map(
    githubReleases.map((release) => [
      normalizeVersion(release.version),
      release,
    ]),
  );

  return [
    ...localReleases.map((release) =>
      mergeLocalRelease(release, githubByVersion),
    ),
    ...githubOnlyReleases(githubReleases, localReleases),
  ];
}

export async function getLatestReleaseRecords(
  limit: number,
): Promise<readonly ReleaseRecord[]> {
  const releases = await getReleaseRecords();
  return releases
    .filter((release) => release.date !== undefined)
    .slice(0, limit);
}

export function feedUpdatedAt(
  releases: readonly ReleaseRecord[],
): string | undefined {
  const firstDated = releases.find((release) => release.date);
  if (firstDated?.date) return new Date(firstDated.date).toISOString();
  const buildTime = process.env.BUILD_TIME;
  return buildTime ? new Date(buildTime).toISOString() : undefined;
}

export function releasePageUrl(release: ReleaseRecord): string {
  return `${SITE_URL}/releases#${release.anchor}`;
}
