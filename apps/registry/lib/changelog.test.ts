import { existsSync } from "node:fs";
import path from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { getChangelogEntries } from "@/lib/changelog";

const repoRoot = path.join(process.cwd(), "..", "..");
const MIGRATION_URL =
  "https://github.com/vllnt/ui/blob/main/packages/ui/MIGRATION.md";

/** Every section body the site renders, read from the given working directory. */
async function renderedBodies(cwd: string): Promise<string> {
  vi.spyOn(process, "cwd").mockReturnValue(cwd);
  const entries = await getChangelogEntries();

  return entries
    .flatMap((entry) => entry.sections.map((section) => section.body))
    .join("\n");
}

/**
 * The changelogs link `./MIGRATION.md`, which is right next to them on GitHub
 * and in the npm tarball. On the site it resolves to `/MIGRATION.md`, which
 * does not exist (#932).
 */
describe("site changelog links", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    ["root CHANGELOG.md (dev and CI)", repoRoot],
    [
      "packages/ui/CHANGELOG.md (the Docker image)",
      path.join(repoRoot, "packages", "ui"),
    ],
  ])(
    "%s: the migration guide links GitHub, not ./MIGRATION.md",
    async (_label, cwd) => {
      const bodies = await renderedBodies(cwd);

      expect(bodies).not.toContain("](./MIGRATION.md)");
      expect(bodies).toContain(`](${MIGRATION_URL})`);
    },
  );

  it("the GitHub link names a file that exists on the branch", () => {
    const repoPath = MIGRATION_URL.replace(
      "https://github.com/vllnt/ui/blob/main/",
      "",
    );

    expect(existsSync(path.join(repoRoot, repoPath))).toBe(true);
  });
});
