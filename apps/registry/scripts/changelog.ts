/**
 * Changelog fragments (`lib/changelog-fragments.ts`), from the repository root:
 *
 * - `pnpm changelog:preview [dir]` prints the would-be `## [Unreleased]`
 *   section of each changelog (or of `dir`: `.` or `packages/ui`).
 * - `pnpm changelog:check [--release]` fails on hand-written `[Unreleased]`
 *   entries or a bad fragment; `--release` also fails while fragments remain.
 * - `pnpm changelog:render` writes the fragments into `[Unreleased]` in place.
 *   For throwaway CI checkouts that pack or copy the changelog; never commit it.
 * - `pnpm changelog:assemble <x.y.z> [--date YYYY-MM-DD|Unreleased]` folds the
 *   fragments into a new `## [x.y.z]` section and deletes them (release PR).
 */

import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  assembleChangelog,
  CHANGELOG_TARGETS,
  checkChangelog,
  previewUnreleased,
  readRenderedChangelog,
} from "../lib/changelog-fragments";

const repoRoot = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "..",
);

const USAGE = [
  "Usage:",
  "  pnpm changelog:preview [. | packages/ui]",
  "  pnpm changelog:check [--release]",
  "  pnpm changelog:render",
  "  pnpm changelog:assemble <x.y.z> [--date YYYY-MM-DD|Unreleased]",
].join("\n");

const directories = CHANGELOG_TARGETS.map((target) => target.directory);

function fileOf(directory: string): string {
  return directory === "." ? "CHANGELOG.md" : `${directory}/CHANGELOG.md`;
}

function usage(): never {
  console.error(USAGE);
  process.exit(2);
}

function preview(arguments_: readonly string[]): void {
  const [only, ...extra] = arguments_;
  if (extra.length > 0) usage();
  if (only !== undefined) {
    process.stdout.write(previewUnreleased(repoRoot, only));
    return;
  }
  directories.forEach((directory, index) => {
    process.stdout.write(
      `${index === 0 ? "" : "\n"}==> ${fileOf(directory)} <==\n${previewUnreleased(repoRoot, directory)}`,
    );
  });
}

function check(arguments_: readonly string[]): void {
  if (arguments_.some((argument) => argument !== "--release")) usage();
  const release = arguments_.includes("--release");
  const problems = directories.flatMap((directory) =>
    checkChangelog(repoRoot, directory, { release }),
  );
  if (problems.length > 0) {
    problems.forEach((problem) => {
      console.error(`::error::${problem}`);
    });
    process.exit(1);
  }
  console.info(
    "Changelogs OK: [Unreleased] is empty and every fragment is valid.",
  );
}

function render(arguments_: readonly string[]): void {
  if (arguments_.length > 0) usage();
  directories.forEach((directory) => {
    writeFileSync(
      path.join(repoRoot, directory, "CHANGELOG.md"),
      readRenderedChangelog(repoRoot, directory),
    );
    console.info(`Rendered the fragments into ${fileOf(directory)}`);
  });
}

function assemble(arguments_: readonly string[]): void {
  const [version, flag, dateArgument, ...extra] = arguments_;
  if (
    version === undefined ||
    extra.length > 0 ||
    (flag !== undefined && (flag !== "--date" || dateArgument === undefined))
  ) {
    usage();
  }
  const date = dateArgument ?? new Date().toISOString().slice(0, 10);
  const problems = directories.flatMap((directory) =>
    checkChangelog(repoRoot, directory),
  );
  if (problems.length > 0) {
    problems.forEach((problem) => {
      console.error(problem);
    });
    process.exit(1);
  }
  directories.forEach((directory) => {
    const count = assembleChangelog(repoRoot, directory, { date, version });
    console.info(
      count === 0
        ? `${fileOf(directory)}: no fragments, left unchanged`
        : `${fileOf(directory)}: folded ${String(count)} fragment(s) into ## [${version}] - ${date}`,
    );
  });
}

const [command, ...rest] = process.argv.slice(2);
const commands: Record<string, (arguments_: readonly string[]) => void> = {
  assemble,
  check,
  preview,
  render,
};
const run = command === undefined ? undefined : commands[command];
if (!run) usage();
try {
  run(rest);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
