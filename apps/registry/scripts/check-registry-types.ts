/**
 * Compile the generated stable items as a consumer would install them.
 * Run after registry:sync-shims or registry:build.
 */
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import ts from "typescript";

import { dependencyName } from "../lib/item-dependencies";
import type { Registry, RegistryItem } from "./registry-types";
import {
  publishedVersion,
  UI_CANARY_RANGE,
  UI_PACKAGE,
} from "./registry-ui-exports";

const registryRoot = fileURLToPath(new URL("../", import.meta.url));
const repoRoot = fileURLToPath(new URL("../../../", import.meta.url));

async function unpackPublishedPackage(directory: string, version: string) {
  // Use an existing npm tarball when running the gate offline.
  const localTarball = process.env.REGISTRY_UI_TARBALL;
  let archive: Buffer;
  if (localTarball) {
    archive = readFileSync(localTarball);
  } else {
    const url = `https://registry.npmjs.org/@vllnt/ui/-/ui-${version}.tgz`;
    const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
    if (!response.ok) {
      throw new Error(
        `Could not fetch ${UI_PACKAGE}@${version}: HTTP ${response.status}.`,
      );
    }
    archive = Buffer.from(await response.arrayBuffer());
  }
  mkdirSync(directory, { recursive: true });
  execFileSync(
    "tar",
    [
      "-xzf",
      "-",
      "-C",
      directory,
      "--strip-components=1",
      "package/package.json",
      "package/dist",
    ],
    {
      input: archive,
    },
  );
  const manifest = JSON.parse(
    readFileSync(join(directory, "package.json"), "utf8"),
  ) as {
    name: string;
    version: string;
    dependencies?: Record<string, string>;
    peerDependencies?: Record<string, string>;
  };
  if (manifest.name !== UI_PACKAGE || manifest.version !== version) {
    throw new Error(
      `Expected the published tarball for ${UI_PACKAGE}@${version}.`,
    );
  }
  return [
    ...Object.keys(manifest.dependencies ?? {}),
    ...Object.keys(manifest.peerDependencies ?? {}),
  ];
}

function linkDependencies(directory: string, names: string[]) {
  const packageDirectories = [
    registryRoot,
    join(repoRoot, "packages/ui"),
    repoRoot,
  ];
  for (const name of new Set(names)) {
    if (name === UI_PACKAGE) continue;
    const target = packageDirectories
      .map((root) => join(root, "node_modules", name))
      .find((path) => existsSync(path));
    if (!target) {
      throw new Error(
        `Cannot resolve ${name} for registry type checking. Run pnpm install --frozen-lockfile.`,
      );
    }
    const destination = join(directory, "node_modules", name);
    mkdirSync(dirname(destination), { recursive: true });
    symlinkSync(target, destination, "junction");
  }
}

function copyItemFiles(destination: string, item: RegistryItem) {
  mkdirSync(destination, { recursive: true });
  return item.files
    .map(({ path }) => {
      const file = join(destination, basename(path));
      if (existsSync(file)) {
        throw new Error(
          `Item "${item.name}" installs multiple files named ${basename(path)}.`,
        );
      }
      copyFileSync(join(registryRoot, path), file);
      return file;
    })
    .filter((file) => /\.[cm]?tsx?$/.test(file));
}

async function checkStableItems(version: string, items: RegistryItem[]) {
  const directory = mkdtempSync(join(tmpdir(), "vllnt-registry-types-"));
  try {
    const stableDependencies = await unpackPublishedPackage(
      join(directory, "node_modules", UI_PACKAGE),
      version,
    );
    linkDependencies(directory, [
      ...stableDependencies,
      ...items.flatMap((item) =>
        [...(item.dependencies ?? []), ...(item.devDependencies ?? [])].map(
          dependencyName,
        ),
      ),
      "@types/node",
      "@types/react",
      "@types/react-dom",
    ]);

    const files = items.flatMap((item) =>
      copyItemFiles(join(directory, item.name), item),
    );
    const program = ts.createProgram(files, {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      jsx: ts.JsxEmit.ReactJSX,
      strict: true,
      skipLibCheck: true,
      noEmit: true,
      types: ["node", "react"],
      typeRoots: [join(directory, "node_modules/@types")],
    });
    const diagnostics = ts.getPreEmitDiagnostics(program);
    if (diagnostics.length) {
      console.error(
        ts.formatDiagnostics(diagnostics, {
          getCanonicalFileName: (path) => path,
          getCurrentDirectory: () => directory,
          getNewLine: () => "\n",
        }),
      );
      throw new Error(
        `Registry items must compile with ${UI_PACKAGE}@${version}.`,
      );
    }
    console.log(
      `Registry type check OK: ${items.length} items against ${UI_PACKAGE}@${version}.`,
    );
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

const registry = JSON.parse(
  readFileSync(join(registryRoot, "registry.json"), "utf8"),
) as Registry;
const itemsByVersion = new Map<string, RegistryItem[]>();
for (const item of registry.items) {
  const dependency = item.dependencies?.find((entry) =>
    entry.startsWith(`${UI_PACKAGE}@`),
  );
  if (!dependency)
    throw new Error(
      `Item "${item.name}" must declare a ${UI_PACKAGE} dependency.`,
    );
  const range = dependency.slice(UI_PACKAGE.length + 1);
  if (range === UI_CANARY_RANGE) continue;
  const version = publishedVersion(range);
  const items = itemsByVersion.get(version) ?? [];
  items.push(item);
  itemsByVersion.set(version, items);
}
for (const [version, items] of itemsByVersion) {
  await checkStableItems(version, items);
}
