import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

type Manifest = {
  dependencies: Record<string, string>;
  peerDependencies: Record<string, string>;
  peerDependenciesMeta: Record<string, { optional?: boolean }>;
};

const packageRoot = join(import.meta.dirname, "..");
const manifest = JSON.parse(
  readFileSync(join(packageRoot, "package.json"), "utf8"),
) as Manifest;
const guide = readFileSync(join(packageRoot, "MIGRATION.md"), "utf8");

const PEER_STEP = "1. Check your peer dependencies";

/** A row of the peer table: the peer, the 0.3.0 cell, then the 0.4.0 cell. */
const PEER_ROW = /^\| `([^`]+)`\s*\|[^|]*\|\s*([^|]+?)\s*\|$/gm;

/** The 0.4.0 cell of each peer in the table of step 1 of the migration guide. */
function documentedCells(markdown: string): Map<string, string> {
  const step =
    markdown.split(/^## /m).find((part) => part.startsWith(PEER_STEP)) ?? "";
  return new Map(
    [...step.matchAll(PEER_ROW)].map(
      ([, name = "", cell = ""]): [string, string] => [name, cell],
    ),
  );
}

const cells = documentedCells(guide);

describe("peer ranges", () => {
  it("documents every peer in the migration guide, and no other", () => {
    expect([...cells.keys()].sort()).toEqual(
      Object.keys(manifest.peerDependencies).sort(),
    );
  });

  it.each(Object.entries(manifest.peerDependencies))(
    "documents %s as %s",
    (name, range) => {
      const cell = cells.get(name) ?? "";
      const optional = manifest.peerDependenciesMeta[name]?.optional === true;

      expect(cell).toContain(`\`${range}\``);
      expect(/\boptional\b/.test(cell)).toBe(optional);
    },
  );
});

describe("lucide-react range", () => {
  const range = manifest.dependencies["lucide-react"] ?? "";

  it("still takes the 0.468 line that 0.3.0 shipped with", () => {
    expect(range).toMatch(/\^0\.468\.\d+/);
  });

  it("takes the 1.x line the icons are built against", () => {
    expect(range).toMatch(/\^1\.\d+\.\d+/);
  });
});
