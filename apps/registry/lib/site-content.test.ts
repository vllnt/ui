import { createHash } from "node:crypto";
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { nativeRegistry } from "./native-registry";
import {
  archiveName,
  emitSiteContent,
  listFiles,
  MANIFEST_FILE,
  packSiteContent,
  SITE_CONTENT_SCHEMA_VERSION,
  type SiteContentManifest,
} from "./site-content";

/** The live registry items, read from registry.json without site code: deprecated ones are not shipped. */
const registryItems = z
  .object({
    items: z.array(
      z.object({ name: z.string(), stability: z.string().optional() }),
    ),
  })
  .parse(
    JSON.parse(readFileSync(path.join(process.cwd(), "registry.json"), "utf8")),
  )
  .items.filter((item) => item.stability !== "deprecated");

/*
 * Reads public/r as registry:build left it, like the publish workflow does
 * (CI runs these tests after the build).
 */
const repoRoot = path.join(process.cwd(), "..", "..");
const publicR = path.join(process.cwd(), "public", "r");
const COMMIT = "0123456789abcdef0123456789abcdef01234567";
const MTIME = 1_700_000_000;

let scratch = "";
let firstDirectory = "";
let manifest: SiteContentManifest;

const readManifest = (directory: string): unknown =>
  JSON.parse(readFileSync(path.join(directory, MANIFEST_FILE), "utf8"));

beforeAll(() => {
  scratch = mkdtempSync(path.join(tmpdir(), "site-content-"));
  firstDirectory = path.join(scratch, "first");
  manifest = emitSiteContent({
    commit: COMMIT,
    outDirectory: firstDirectory,
    repoRoot,
  });
});

afterAll(() => {
  if (scratch) rmSync(scratch, { force: true, recursive: true });
});

describe("site content", () => {
  it("copies every public/r file byte for byte", () => {
    const publicFiles = listFiles(publicR);
    expect(publicFiles).toContain("registry.json");

    const differing = publicFiles.filter(
      (file) =>
        !readFileSync(path.join(publicR, file)).equals(
          readFileSync(path.join(firstDirectory, "r", file)),
        ),
    );
    expect(differing).toEqual([]);
  });

  it("has an r/<name>.json for every registry item", () => {
    const missing = registryItems
      .map((item) => `r/${item.name}.json`)
      .filter((file) => !manifest.files.some((entry) => entry.path === file));
    expect(missing).toEqual([]);
  });

  it("lists every emitted file in the manifest, and nothing else", () => {
    const emitted = listFiles(firstDirectory).filter(
      (file) => file !== MANIFEST_FILE,
    );
    expect(manifest.files.map((entry) => entry.path)).toEqual(emitted);

    const wrong = manifest.files.filter((entry) => {
      const content = readFileSync(path.join(firstDirectory, entry.path));
      const digest = createHash("sha256").update(content).digest("hex");
      return digest !== entry.sha256 || content.length !== entry.size;
    });
    expect(wrong).toEqual([]);
    expect(readManifest(firstDirectory)).toEqual(manifest);
  });

  it("states the schema version, package versions and commit", () => {
    expect(readManifest(firstDirectory)).toMatchObject({
      packages: {
        "@vllnt/ui": expect.any(String),
        "@vllnt/ui-core": expect.any(String),
        "@vllnt/ui-native": expect.any(String),
      },
      schemaVersion: SITE_CONTENT_SCHEMA_VERSION,
      source: { commit: COMMIT },
    });
    expect(SITE_CONTENT_SCHEMA_VERSION).toBe(1);
  });

  it("emits every input the site reads", () => {
    const paths = new Set(manifest.files.map((entry) => entry.path));
    const slugs = readdirSync(
      path.join(process.cwd(), "content", "components"),
    );
    const required = [
      "r/native/registry.json",
      "r/design.json",
      "metadata/component-metadata.json",
      "metadata/component-slugs.json",
      "metadata/demos.json",
      "metadata/exports.json",
      "DESIGN.md",
      "CHANGELOG.md",
      "ui/CHANGELOG.md",
      "ui/themes/presets.css",
      "design/tokens.json",
      "native/registry.json",
      "native/parity.json",
      "components/button/examples.json",
      "components/button/props.json",
      ...registryItems.map((item) => `source/web/${item.name}.tsx`),
      ...nativeRegistry.components.map(
        (component) => `source/native/${component.name}.tsx`,
      ),
      ...slugs.flatMap((slug) => [
        `content/components/${slug}/en.mdx`,
        `content/components/${slug}/fr.mdx`,
      ]),
    ];
    expect(required.filter((file) => !paths.has(file))).toEqual([]);
    expect(
      JSON.parse(
        readFileSync(
          path.join(firstDirectory, "metadata/exports.json"),
          "utf8",
        ),
      ),
    ).toContain("Button");
  });

  it("lists every story tagged demo in metadata/demos.json", () => {
    const demos = z
      .array(
        z.strictObject({
          component: z.string().min(1),
          durationMs: z.number().int().positive(),
          id: z.string().regex(/^[a-z0-9-]+--[a-z0-9-]+$/),
          title: z.string().min(1),
        }),
      )
      .parse(
        JSON.parse(
          readFileSync(
            path.join(firstDirectory, "metadata/demos.json"),
            "utf8",
          ),
        ),
      );
    const metadata = z
      .record(
        z.string(),
        z.object({ stories: z.array(z.object({ id: z.string() })) }),
      )
      .parse(
        JSON.parse(
          readFileSync(
            path.join(firstDirectory, "metadata/component-metadata.json"),
            "utf8",
          ),
        ),
      );
    const unknown = demos.filter(
      (demo) =>
        !metadata[demo.component]?.stories.some(
          (story) => story.id === demo.id,
        ),
    );
    expect(unknown).toEqual([]);

    // Found independently of the generator: each `export const` in every story
    // file whose own text has a `tags` array naming "demo".
    const storiesRoot = path.join(repoRoot, "packages/ui/src");
    const tagged = listFiles(storiesRoot)
      .filter((file) => file.endsWith(".stories.tsx"))
      .flatMap((file) =>
        readFileSync(path.join(storiesRoot, file), "utf8")
          .split(/^export const /m)
          .slice(1)
          .filter((story) => /\btags\s*:\s*\[[^\]]*["']demo["']/.test(story))
          .map((story) => `${file}#${story.split(/\W/, 1)[0] ?? ""}`),
      );
    expect(tagged.length).toBeGreaterThan(0);
    expect(demos).toHaveLength(tagged.length);
  });

  it("refuses a folder that is not empty", () => {
    expect(() =>
      emitSiteContent({
        commit: COMMIT,
        outDirectory: firstDirectory,
        repoRoot,
      }),
    ).toThrow(/not empty/);
  });

  it("packs byte-identical archives from two runs", () => {
    const secondDirectory = path.join(scratch, "second");
    emitSiteContent({
      commit: COMMIT,
      outDirectory: secondDirectory,
      repoRoot,
    });
    const first = packSiteContent(
      firstDirectory,
      path.join(scratch, "a"),
      MTIME,
    );
    const second = packSiteContent(
      secondDirectory,
      path.join(scratch, "b"),
      MTIME,
    );

    const name = archiveName(manifest.packages["@vllnt/ui"]);
    expect(path.basename(first.archive)).toBe(name);
    expect(
      readFileSync(first.archive).equals(readFileSync(second.archive)),
    ).toBe(true);
    expect(readFileSync(first.checksum, "utf8")).toBe(
      `${first.sha256}  ${name}\n`,
    );
    expect(statSync(first.archive).size).toBeGreaterThan(0);
  });
});
