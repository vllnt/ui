import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";

import { z } from "zod";

// The token file itself, not lib/design-guide.ts: that module also parses
// DESIGN.md for the site, and the emit reads the tokens and nothing else.
import designTokens from "../../../packages/design/tokens.json";

import { readRenderedChangelog } from "./changelog-fragments";
import {
  findComponentSourceFile,
  listComponentDirectories,
} from "./component-directory";
import { nativeRegistry } from "./native-registry";
import { collectPublicExports } from "./public-exports";

/**
 * Version of the site content layout and manifest shape. Bump it on any
 * breaking change: a file moves or disappears, or a field changes meaning.
 */
export const SITE_CONTENT_SCHEMA_VERSION = 1;

/** The packages whose versions the manifest records, by package folder. */
export const SITE_CONTENT_PACKAGES = {
  "@vllnt/ui": "packages/ui",
  "@vllnt/ui-core": "packages/ui-core",
  "@vllnt/ui-native": "packages/ui-native",
} as const;

type PackageName = keyof typeof SITE_CONTENT_PACKAGES;

/** One emitted file, by its path inside the content folder. */
export type SiteContentFile = {
  readonly path: string;
  readonly sha256: string;
  readonly size: number;
};

/** `manifest.json` at the root of the content folder. */
export type SiteContentManifest = {
  readonly files: readonly SiteContentFile[];
  readonly packages: Readonly<Record<PackageName, string>>;
  readonly schemaVersion: typeof SITE_CONTENT_SCHEMA_VERSION;
  readonly source: { readonly commit: string };
};

/** The archive and checksum file that {@link packSiteContent} writes. */
export type SiteContentArchive = {
  readonly archive: string;
  readonly checksum: string;
  readonly sha256: string;
};

export const MANIFEST_FILE = "manifest.json";

/** Repository files copied as they are: [source path, path in the content]. */
const VERBATIM_FILES: readonly (readonly [string, string])[] = [
  [
    "apps/registry/lib/component-metadata.json",
    "metadata/component-metadata.json",
  ],
  ["apps/registry/lib/component-slugs.json", "metadata/component-slugs.json"],
  ["apps/registry/lib/component-demos.json", "metadata/demos.json"],
  ["DESIGN.md", "DESIGN.md"],
  ["packages/ui/themes/presets.css", "ui/themes/presets.css"],
  ["packages/design/tokens.json", "design/tokens.json"],
  ["packages/ui-native/registry.json", "native/registry.json"],
  ["packages/ui-native/parity.json", "native/parity.json"],
];

/** Changelogs, with their `changelog.d/` fragments rendered into `[Unreleased]`: [folder, path in the content]. */
const CHANGELOG_FILES: readonly (readonly [string, string])[] = [
  [".", "CHANGELOG.md"],
  ["packages/ui", "ui/CHANGELOG.md"],
];

const COMPONENT_DATA_FILES = ["examples.json", "meta.json", "props.json"];

const registryFileSchema = z.object({
  items: z.array(z.object({ name: z.string() })),
});

const packageFileSchema = z.object({ version: z.string().min(1) });

const archiveManifestSchema = z.object({
  packages: z.object({ "@vllnt/ui": z.string() }),
});

type Emit = (target: string, content: Buffer | string) => void;

const sha256 = (content: Buffer): string =>
  createHash("sha256").update(content).digest("hex");

const toPosix = (relativePath: string): string =>
  relativePath.split(path.sep).join("/");

const readJson = (filePath: string): unknown =>
  JSON.parse(readFileSync(filePath, "utf8"));

/**
 * Every file under `directory`, as sorted forward-slash relative paths.
 *
 * @param directory - Folder to walk.
 * @returns Relative file paths, sorted by code unit.
 */
export function listFiles(directory: string): string[] {
  return readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      toPosix(
        path.relative(directory, path.join(entry.parentPath, entry.name)),
      ),
    )
    .sort();
}

const readPackageVersions = (repoRoot: string): Record<PackageName, string> => {
  const read = (name: PackageName): string =>
    packageFileSchema.parse(
      readJson(
        path.join(repoRoot, SITE_CONTENT_PACKAGES[name], "package.json"),
      ),
    ).version;
  return {
    "@vllnt/ui": read("@vllnt/ui"),
    "@vllnt/ui-core": read("@vllnt/ui-core"),
    "@vllnt/ui-native": read("@vllnt/ui-native"),
  };
};

const copyTree = (from: string, target: string, emit: Emit): void => {
  listFiles(from).forEach((file) => {
    emit(`${target}/${file}`, readFileSync(path.join(from, file)));
  });
};

const createEmitter =
  (outDirectory: string): Emit =>
  (target, content) => {
    const filePath = path.join(outDirectory, target);
    if (existsSync(filePath)) throw new Error(`${target} is emitted twice.`);
    mkdirSync(path.dirname(filePath), { recursive: true });
    writeFileSync(filePath, content);
  };

const emitRegistry = (repoRoot: string, emit: Emit): void => {
  const publicR = path.join(repoRoot, "apps/registry/public/r");
  if (!existsSync(path.join(publicR, "registry.json"))) {
    throw new Error(`${publicR}/registry.json is missing: run registry:build.`);
  }
  copyTree(publicR, "r", emit);
  emit("r/native/registry.json", JSON.stringify(nativeRegistry));
  emit("r/design.json", JSON.stringify(designTokens));
  const exportNames = [
    ...collectPublicExports(path.join(repoRoot, "packages/ui/src/index.ts")),
  ].sort();
  emit(
    "metadata/exports.json",
    `${JSON.stringify(exportNames, undefined, 2)}\n`,
  );
};

const emitComponents = (repoRoot: string, emit: Emit): void => {
  const componentsRoot = path.join(repoRoot, "packages/ui/src/components");
  const registry = registryFileSchema.parse(
    readJson(path.join(repoRoot, "apps/registry/registry.json")),
  );
  registry.items.forEach(({ name }) => {
    const sourceFile = findComponentSourceFile(componentsRoot, name);
    if (sourceFile) emit(`source/web/${name}.tsx`, readFileSync(sourceFile));
  });
  nativeRegistry.components.forEach(({ name, source }) => {
    const sourceFile = path.join(repoRoot, "packages/ui-native", source);
    emit(`source/native/${name}.tsx`, readFileSync(sourceFile));
  });
  listComponentDirectories(componentsRoot).forEach(({ directory, name }) => {
    COMPONENT_DATA_FILES.map((file) => path.join(directory, file))
      .filter((filePath) => existsSync(filePath))
      .forEach((filePath) => {
        const target = `components/${name}/${path.basename(filePath)}`;
        emit(target, readFileSync(filePath));
      });
  });
};

const buildManifest = (
  outDirectory: string,
  repoRoot: string,
  commit: string,
): SiteContentManifest => ({
  files: listFiles(outDirectory).map((file) => {
    const content = readFileSync(path.join(outDirectory, file));
    return { path: file, sha256: sha256(content), size: content.length };
  }),
  packages: readPackageVersions(repoRoot),
  schemaVersion: SITE_CONTENT_SCHEMA_VERSION,
  source: { commit },
});

/**
 * Writes the build-time content the external site reads into `outDirectory`,
 * then `manifest.json` listing every other file. Reads `public/r` as the last
 * `registry:build` left it, so run that build first.
 *
 * @param options - `repoRoot`, the `commit` the content comes from, and
 *   `outDirectory`, which must be missing or empty.
 * @returns The manifest that it wrote.
 */
export function emitSiteContent(options: {
  readonly commit: string;
  readonly outDirectory: string;
  readonly repoRoot: string;
}): SiteContentManifest {
  const { commit, outDirectory, repoRoot } = options;
  if (existsSync(outDirectory) && readdirSync(outDirectory).length > 0) {
    throw new Error(`${outDirectory} is not empty.`);
  }
  const emit = createEmitter(outDirectory);
  emitRegistry(repoRoot, emit);
  copyTree(
    path.join(repoRoot, "apps/registry/content/components"),
    "content/components",
    emit,
  );
  emitComponents(repoRoot, emit);
  VERBATIM_FILES.forEach(([from, target]) => {
    emit(target, readFileSync(path.join(repoRoot, from)));
  });
  CHANGELOG_FILES.forEach(([directory, target]) => {
    emit(target, readRenderedChangelog(repoRoot, directory));
  });
  const manifest = buildManifest(outDirectory, repoRoot, commit);
  emit(MANIFEST_FILE, `${JSON.stringify(manifest, undefined, 2)}\n`);
  return manifest;
}

/**
 * The archive file name for a `@vllnt/ui` version.
 *
 * @param version - `@vllnt/ui` version, stable or canary.
 * @returns The name, e.g. `ui-site-content-0.5.0.tar.gz`.
 */
export const archiveName = (version: string): string =>
  `ui-site-content-${version}.tar.gz`;

const tarball = (contentDirectory: string, mtime: number): Buffer => {
  const result = spawnSync(
    process.env.TAR ?? "tar",
    [
      "--create",
      "--file=-",
      "--format=ustar",
      "--no-recursion",
      "--owner=0",
      "--group=0",
      "--numeric-owner",
      "--mode=a=r,u+w",
      `--mtime=@${String(mtime)}`,
      `--directory=${contentDirectory}`,
      "--null",
      "--files-from=-",
    ],
    {
      input: `${listFiles(contentDirectory).join("\0")}\0`,
      maxBuffer: 1024 * 1024 * 1024,
    },
  );
  if (result.status !== 0) {
    throw new Error(`GNU tar failed (set TAR): ${result.stderr.toString()}`);
  }
  return result.stdout;
};

/**
 * Packs a content folder into `ui-site-content-<version>.tar.gz` plus a
 * `sha256sum`-style `.sha256` file. The same folder and `mtime` always give
 * the same bytes: sorted entries, fixed owner, mode and mtime, no gzip
 * timestamp. Needs GNU tar (`TAR` overrides the binary).
 *
 * @param contentDirectory - Folder that {@link emitSiteContent} wrote.
 * @param archiveDirectory - Folder for the archive and checksum.
 * @param mtime - Unix seconds stamped on every entry (the commit time).
 * @returns The archive and checksum paths and the archive sha256.
 */
export function packSiteContent(
  contentDirectory: string,
  archiveDirectory: string,
  mtime: number,
): SiteContentArchive {
  const { packages } = archiveManifestSchema.parse(
    readJson(path.join(contentDirectory, MANIFEST_FILE)),
  );
  const gzipped = gzipSync(tarball(contentDirectory, mtime), { level: 9 });
  const name = archiveName(packages["@vllnt/ui"]);
  const archive = path.join(archiveDirectory, name);
  const checksum = `${archive}.sha256`;
  const digest = sha256(gzipped);
  mkdirSync(archiveDirectory, { recursive: true });
  writeFileSync(archive, gzipped);
  writeFileSync(checksum, `${digest}  ${name}\n`);
  return { archive, checksum, sha256: digest };
}
