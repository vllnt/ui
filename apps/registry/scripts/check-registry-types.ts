/**
 * Compile the generated stable items as a consumer would install them.
 * Run after registry:sync-shims or registry:build.
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

import ts from "typescript";

import { dependencyName } from "../lib/item-dependencies";
import {
  linkDependencies,
  unpackPublishedPackage,
} from "./registry-published-package";
import type { Registry, RegistryItem } from "./registry-types";
import {
  publishedVersion,
  UI_CANARY_RANGE,
  UI_PACKAGE,
} from "./registry-ui-exports";

const registryRoot = fileURLToPath(new URL("../", import.meta.url));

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
