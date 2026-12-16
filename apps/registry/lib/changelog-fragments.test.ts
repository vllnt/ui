import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  assembleChangelog,
  checkChangelog,
  parseFragment,
  previewUnreleased,
  readRenderedChangelog,
  releaseDirectories,
} from "@/lib/changelog-fragments";

const HEADER =
  "# Changelog\n\n## [Unreleased]\n\n## [0.4.0] - 2026-12-03\n\n### Added\n\n- Old entry.\n";

let repoRoot = "";

function write(relativePath: string, content: string): void {
  const file = path.join(repoRoot, relativePath);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
}

function fragment(type: string, body: string): string {
  return `---\ntype: ${type}\n---\n${body}\n`;
}

function read(relativePath: string): string {
  return readFileSync(path.join(repoRoot, relativePath), "utf8");
}

beforeEach(() => {
  repoRoot = mkdtempSync(path.join(tmpdir(), "changelog-fragments-"));
  write("CHANGELOG.md", HEADER);
  write("packages/ui/CHANGELOG.md", HEADER);
  write("packages/ui-core/CHANGELOG.md", HEADER);
});

afterEach(() => {
  rmSync(repoRoot, { force: true, recursive: true });
});

describe("parseFragment", () => {
  it("reads the type and the entry", () => {
    expect(
      parseFragment("fix-a.md", fragment("Fixed", "- **A** - b.")),
    ).toEqual({ body: "- **A** - b.", fileName: "fix-a.md", type: "Fixed" });
  });

  it.each([
    ["Fix-A.md", fragment("Fixed", "- a"), "kebab-case"],
    ["a.md", "- no front matter\n", "start the file with front matter"],
    ["a.md", fragment("Fixes", "- a"), "Breaking | Changed | Added"],
    ["a.md", "---\ntype: Fixed\npr: 12\n---\n- a\n", "exactly"],
    ["a.md", fragment("Fixed", "Plain text"), 'starting with "- "'],
    [
      "a.md",
      fragment("Fixed", "- A.\n\n## [9.9.9] - 2026-01-01\n\n- Fake."),
      'no line may start with "#"',
    ],
    [
      "a.md",
      fragment("Fixed", "- A.\n### Fixed"),
      'no line may start with "#"',
    ],
  ])("rejects %s (%j) and names the fix", (name, text, fix) => {
    expect(() => parseFragment(name, text)).toThrow(fix);
  });
});

describe("rendering", () => {
  it("leaves a changelog with no fragments unchanged", () => {
    expect(readRenderedChangelog(repoRoot, "packages/ui")).toBe(HEADER);
  });

  it("puts one heading per type, in release order, entries by file name", () => {
    write("packages/ui/changelog.d/b.md", fragment("Fixed", "- B fix."));
    write("packages/ui/changelog.d/a.md", fragment("Fixed", "- A fix."));
    write("packages/ui/changelog.d/c.md", fragment("Added", "- C add."));
    write("packages/ui/changelog.d/README.md", "Not a fragment.\n");

    expect(previewUnreleased(repoRoot, "packages/ui")).toBe(
      "## [Unreleased]\n\n### Added\n\n- C add.\n\n### Fixed\n\n- A fix.\n\n- B fix.\n",
    );
    expect(readRenderedChangelog(repoRoot, "packages/ui")).toBe(
      "# Changelog\n\n## [Unreleased]\n\n### Added\n\n- C add.\n\n### Fixed\n\n- A fix.\n\n- B fix.\n\n## [0.4.0] - 2026-12-03\n\n### Added\n\n- Old entry.\n",
    );
  });

  it("spaces root entries with no blank line", () => {
    write("changelog.d/a.md", fragment("Fixed", "- A."));
    write("changelog.d/b.md", fragment("Fixed", "- B."));

    expect(previewUnreleased(repoRoot, ".")).toBe(
      "## [Unreleased]\n\n### Fixed\n\n- A.\n- B.\n",
    );
  });

  it("refuses to mix fragments with hand-written entries", () => {
    write(
      "packages/ui/CHANGELOG.md",
      HEADER.replace("## [Unreleased]\n", "## [Unreleased]\n\n- Hand.\n"),
    );
    write("packages/ui/changelog.d/a.md", fragment("Fixed", "- A."));

    expect(() => readRenderedChangelog(repoRoot, "packages/ui")).toThrow(
      "Move the entries into changelog.d/ fragments",
    );
  });
});

describe("checkChangelog", () => {
  it("passes an empty [Unreleased] with valid fragments", () => {
    write("packages/ui/changelog.d/a.md", fragment("Fixed", "- A."));

    expect(checkChangelog(repoRoot, "packages/ui")).toEqual([]);
  });

  it("fails a hand-edited [Unreleased] and names the fragment folder", () => {
    write(
      "packages/ui/CHANGELOG.md",
      HEADER.replace(
        "## [Unreleased]\n",
        "## [Unreleased]\n\n### Fixed\n\n- Hand.\n",
      ),
    );

    expect(checkChangelog(repoRoot, "packages/ui")).toEqual([
      expect.stringContaining(
        'keep "## [Unreleased]" empty. Move each entry into its own packages/ui/changelog.d/<slug>.md',
      ),
    ]);
  });

  it("fails a fragment with a bad type", () => {
    write("changelog.d/a.md", fragment("Feature", "- A."));

    expect(checkChangelog(repoRoot, ".")).toEqual([
      expect.stringContaining(
        'changelog.d/a.md: front matter must be exactly "type: <Breaking',
      ),
    ]);
  });

  it("fails a fragment that would render a fake release heading", () => {
    write(
      "packages/ui/changelog.d/a.md",
      fragment("Fixed", "- A.\n\n## [9.9.9] - 2026-01-01"),
    );

    expect(checkChangelog(repoRoot, "packages/ui")).toEqual([
      expect.stringContaining(
        "packages/ui/changelog.d/a.md: no line may start",
      ),
    ]);
  });

  it("fails an entry in changelog.d/ that is not a file", () => {
    write("changelog.d/sub/x.md", fragment("Fixed", "- Nested."));

    expect(checkChangelog(repoRoot, ".")).toEqual([
      expect.stringContaining(
        "changelog.d/sub is not a fragment file: move each fragment to changelog.d/<slug>.md",
      ),
    ]);
  });

  it("fails a release while fragments remain", () => {
    write("changelog.d/a.md", fragment("Fixed", "- A."));

    expect(checkChangelog(repoRoot, ".", { release: true })).toEqual([
      expect.stringContaining("pnpm changelog:assemble <x.y.z>"),
    ]);
  });
});

describe("assembleChangelog", () => {
  it("folds two PRs' fragments into one release section with one heading per type", () => {
    write(
      "packages/ui/changelog.d/pr-1-fix.md",
      fragment("Fixed", "- PR 1 fix."),
    );
    write(
      "packages/ui/changelog.d/pr-2-fix.md",
      fragment("Fixed", "- PR 2 fix."),
    );
    write(
      "packages/ui/changelog.d/pr-2-add.md",
      fragment("Added", "- PR 2 add."),
    );

    expect(
      assembleChangelog(repoRoot, "packages/ui", {
        date: "2026-12-10",
        version: "0.5.0",
      }),
    ).toBe(3);

    const changelog = read("packages/ui/CHANGELOG.md");
    expect(changelog).toBe(
      "# Changelog\n\n## [Unreleased]\n\n## [0.5.0] - 2026-12-10\n\n### Added\n\n- PR 2 add.\n\n### Fixed\n\n- PR 1 fix.\n\n- PR 2 fix.\n\n## [0.4.0] - 2026-12-03\n\n### Added\n\n- Old entry.\n",
    );
    expect(readdirSync(path.join(repoRoot, "packages/ui/changelog.d"))).toEqual(
      [],
    );
    expect(checkChangelog(repoRoot, "packages/ui", { release: true })).toEqual(
      [],
    );
  });

  it("leaves a changelog with no fragments untouched", () => {
    expect(
      assembleChangelog(repoRoot, ".", {
        date: "2026-12-10",
        version: "0.5.0",
      }),
    ).toBe(0);
    expect(read("CHANGELOG.md")).toBe(HEADER);
  });

  it("refuses a version that already has a section, and keeps the fragments", () => {
    write("changelog.d/a.md", fragment("Fixed", "- A."));

    expect(() =>
      assembleChangelog(repoRoot, ".", {
        date: "2026-12-10",
        version: "0.4.0",
      }),
    ).toThrow("already has a ## [0.4.0] section");
    expect(read("CHANGELOG.md")).toBe(HEADER);
    expect(readdirSync(path.join(repoRoot, "changelog.d"))).toEqual(["a.md"]);
  });

  it.each([
    [{ date: "2026-12-10", version: "v0.5.0" }, "Version must be x.y.z"],
    [{ date: "10 Dec", version: "0.5.0" }, "Date must be YYYY-MM-DD"],
  ])("rejects %j", (release, message) => {
    expect(() => assembleChangelog(repoRoot, ".", release)).toThrow(message);
  });
});

describe("the ui-core changelog", () => {
  it("renders its fragments into [Unreleased], one blank line between entries", () => {
    write("packages/ui-core/changelog.d/a.md", fragment("Added", "- A add."));
    write("packages/ui-core/changelog.d/b.md", fragment("Added", "- B add."));
    write("packages/ui-core/changelog.d/c.md", fragment("Fixed", "- C fix."));

    expect(readRenderedChangelog(repoRoot, "packages/ui-core")).toBe(
      "# Changelog\n\n## [Unreleased]\n\n### Added\n\n- A add.\n\n- B add.\n\n### Fixed\n\n- C fix.\n\n## [0.4.0] - 2026-12-03\n\n### Added\n\n- Old entry.\n",
    );
  });

  it("fails a hand-edited [Unreleased] and a bad fragment", () => {
    write(
      "packages/ui-core/CHANGELOG.md",
      HEADER.replace(
        "## [Unreleased]\n",
        "## [Unreleased]\n\n### Fixed\n\n- Hand.\n",
      ),
    );
    write("packages/ui-core/changelog.d/a.md", fragment("Feature", "- A."));

    expect(checkChangelog(repoRoot, "packages/ui-core")).toEqual([
      expect.stringContaining(
        'keep "## [Unreleased]" empty. Move each entry into its own packages/ui-core/changelog.d/<slug>.md',
      ),
      expect.stringContaining("packages/ui-core/changelog.d/a.md"),
    ]);
  });

  it("tells a release that finds fragments to name the folder", () => {
    write("packages/ui-core/changelog.d/a.md", fragment("Added", "- A add."));

    expect(
      checkChangelog(repoRoot, "packages/ui-core", { release: true }),
    ).toEqual([
      expect.stringContaining(
        "pnpm changelog:assemble <x.y.z> packages/ui-core",
      ),
    ]);
  });

  it("folds its fragments into a release section left undated", () => {
    write("packages/ui-core/changelog.d/a.md", fragment("Added", "- A add."));

    expect(
      assembleChangelog(repoRoot, "packages/ui-core", {
        date: "Unreleased",
        version: "0.5.0",
      }),
    ).toBe(1);
    expect(read("packages/ui-core/CHANGELOG.md")).toBe(
      "# Changelog\n\n## [Unreleased]\n\n## [0.5.0] - Unreleased\n\n### Added\n\n- A add.\n\n## [0.4.0] - 2026-12-03\n\n### Added\n\n- Old entry.\n",
    );
  });
});

describe("releaseDirectories", () => {
  it("names the changelogs that release with the web version when no folder is given", () => {
    expect(releaseDirectories()).toEqual([".", "packages/ui"]);
  });

  it("names only the folder asked for, even one that has its own version", () => {
    expect(releaseDirectories("packages/ui-core")).toEqual([
      "packages/ui-core",
    ]);
  });

  it("rejects a folder that takes no fragments", () => {
    expect(() => releaseDirectories("packages/ui-native")).toThrow(
      "packages/ui-native takes no changelog fragments",
    );
  });
});
