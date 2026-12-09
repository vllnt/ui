/**
 * Registry integrity check.
 *
 * Guards regressions surfaced in the 0.3.0 review, plus shim portability:
 *   1. Coverage — a component with a story AND a test must appear in
 *      registry.json (or be an explicitly documented exclusion). New components
 *      were shipped without a registry entry, so shadcn users could not install
 *      them.
 *   2. Item completeness — every item needs a `version`, `stability`, and an
 *      `@vllnt/ui` dependency (area/bar/line-chart shipped missing all three).
 *   3. Install target — each item declares a published caret range with a
 *      snapshot, or the canary dist-tag.
 *   4. Shim portability — relative imports may only point to helper files
 *      installed by the same item.
 *   5. Shim imports resolve — bindings from "@vllnt/ui" must exist in the
 *      snapshot for the declared range (the source barrel for canary).
 *      Preset rules used by a shim must also exist in that range.
 *   6. Imported packages are dependencies — every npm package a shim imports
 *      (other than React, React DOM and Next.js) must be in its item's
 *      "dependencies". With pnpm, a dependency of "@vllnt/ui" such as
 *      "@ui-sdk/react" does not resolve from the app (#1133).
 *   7. No registry item imports "next" or "next/*"; components use the
 *      framework adapter instead.
 *
 * Usage: pnpm -F @vllnt/ui-registry registry:integrity
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { listComponentDirectories } from "../lib/component-directory";
import {
  dependencyName,
  importedPackages,
  NEXT_PACKAGE,
  nextImportErrors,
} from "../lib/item-dependencies";
import { readNativeOnlyNames } from "../lib/native-only";
import { collectPublicExports } from "../lib/public-exports";
import { REGISTRY_HELPER_DIR } from "./inline-library-helpers";
import {
  missingUiExports,
  missingItemUiPresetRules,
  readPublishedExports,
  UI_CANARY_RANGE,
  UI_PACKAGE,
} from "./registry-ui-exports";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(scriptDir, "../../..");
const componentsRoot = join(repoRoot, "packages/ui/src/components");
const registryJsonPath = join(repoRoot, "apps/registry/registry.json");
const packageEntry = join(repoRoot, "packages/ui/src/index.ts");
const nativeRegistryPath = join(repoRoot, "packages/ui-native/registry.json");

/**
 * Components that legitimately have a story + test but are NOT registry items.
 * Keep this list small and documented. When the single-file-shim limitation is
 * lifted, move social-fab / static-code into registry.json and drop them here.
 */
const EXCLUDED = new Set<string>([
  "chart", // meta directory — shipped as area-chart / bar-chart / line-chart
  "site-footer", // imports the shell layout constants, which the package does not export
  "site-header", // multi-file (imports ./nav-parts, ./network-switcher) and shell constants
  "site-header-static", // multi-file (imports ../site-header/nav-parts) and shell constants
  "skip-link", // imports the shell layout constants, which the package does not export
  "social-fab", // multi-file (imports ./use-social-fab) — single-file shim cannot inline it yet
  "static-code", // multi-file (imports ./static-code-copy) — single-file shim cannot inline it yet
  "theme-bar", // imports the shell layout constants, which the package does not export
]);

type RegistryItem = {
  dependencies?: string[];
  files?: { path: string; type: string }[];
  name: string;
  native?: {
    availability?: string;
    channel?: string;
    compatibility?: string;
    package?: string;
    source?: string;
    status?: string;
  };
  platforms?: string[];
  stability?: string;
  version?: string;
};

type Registry = { items: RegistryItem[] };
type NativeRegistry = {
  availability: "package" | "source";
  components: {
    compatibility: "native-adapted" | "portable-options";
    name: string;
    source: string;
  }[];
  installation: { available: boolean };
};

const registry = JSON.parse(readFileSync(registryJsonPath, "utf8")) as Registry;
const nativeRegistry = JSON.parse(
  readFileSync(nativeRegistryPath, "utf8"),
) as NativeRegistry;
const itemNames = new Set(registry.items.map((item) => item.name));
const errors: string[] = [];

for (const { directory, name } of listComponentDirectories(componentsRoot)) {
  const files = readdirSync(directory);
  const hasStory = files.some((file) => file.endsWith(".stories.tsx"));
  const hasTest = files.some((file) => file.endsWith(".test.tsx"));
  if (hasStory && hasTest && !itemNames.has(name) && !EXCLUDED.has(name)) {
    errors.push(
      `Component "${name}" has a story + test but is missing from registry.json. ` +
        `Add it to items[] (or to EXCLUDED in this script if intentional).`,
    );
  }
}

const depVersions = new Set<string>();
const exportsByRange = new Map<string, ReadonlySet<string>>();
const publicExports = collectPublicExports(packageEntry);
exportsByRange.set(UI_CANARY_RANGE, publicExports);

const itemRanges = new Map<string, string>();
for (const item of registry.items) {
  if (!item.version) errors.push(`Item "${item.name}" is missing "version".`);
  if (!item.stability) {
    errors.push(`Item "${item.name}" is missing "stability".`);
  }
  const platforms = item.platforms ?? [];
  const platformSet = new Set(platforms);
  if (platforms.length === 0) {
    errors.push(`Item "${item.name}" is missing "platforms".`);
  }
  if (platformSet.size !== platforms.length) {
    errors.push(`Item "${item.name}" has duplicate platforms.`);
  }
  if (platforms.some((platform) => platform !== "web" && platform !== "native")) {
    errors.push(`Item "${item.name}" has an unsupported platform.`);
  }
  if (platforms[0] !== "web") {
    errors.push(`Item "${item.name}" must list "web" first.`);
  }
  if (platformSet.has("native") !== Boolean(item.native)) {
    errors.push(
      `Item "${item.name}" must include native metadata exactly when native is supported.`,
    );
  }
  if (
    item.native &&
    (item.native.package !== "@vllnt/ui-native" ||
      item.native.channel !== "canary" ||
      item.native.status !== "experimental" ||
      item.native.availability !== nativeRegistry.availability ||
      !["native-adapted", "portable-options"].includes(
        item.native.compatibility ?? "",
      ) ||
      !item.native.source)
  ) {
    errors.push(`Item "${item.name}" has invalid native renderer metadata.`);
  }
  const uiDeps = (item.dependencies ?? []).filter((dep) =>
    dep.startsWith(`${UI_PACKAGE}@`),
  );
  const [uiDep] = uiDeps;
  if (!uiDep || uiDeps.length !== 1) {
    errors.push(
      `Item "${item.name}" must declare exactly one "@vllnt/ui" target.`,
    );
    continue;
  }
  const range = uiDep.slice(UI_PACKAGE.length + 1);
  depVersions.add(range);
  itemRanges.set(item.name, range);
  if (!exportsByRange.has(range)) {
    try {
      exportsByRange.set(range, readPublishedExports(range));
    } catch (error) {
      errors.push(`Item "${item.name}": ${String(error)}`);
    }
  }
}

const RELATIVE_SPECIFIER =
  /(\bfrom\s+|\bimport\s*(?:\(\s*)?)["'](\.{1,2}\/[^"']+)["']/g;
const importsByItem = new Map<string, string[]>();
for (const item of registry.items) {
  const range = itemRanges.get(item.name);
  const targetExports = range && exportsByRange.get(range);
  const files = item.files ?? [];
  const sources = new Map<string, string>();
  const localHelpers = new Set(
    files
      .filter(
        (file) =>
          file.type === "registry:component" &&
          dirname(file.path) === REGISTRY_HELPER_DIR,
      )
      .map((file) => `./${basename(file.path, ".ts")}`),
  );
  for (const file of files) {
    const shimPath = join(repoRoot, "apps/registry", file.path);
    if (!existsSync(shimPath)) {
      errors.push(
        `Shim "${file.path}" is missing. Run \`pnpm -F @vllnt/ui-registry registry:build\` first.`,
      );
      continue;
    }
    const shimSource = readFileSync(shimPath, "utf8");
    sources.set(file.path, shimSource);
    for (const [, operation, specifier] of shimSource.matchAll(
      RELATIVE_SPECIFIER,
    )) {
      if (
        file.type !== "registry:component" ||
        operation?.includes("(") ||
        !specifier ||
        !localHelpers.has(specifier)
      ) {
        errors.push(
          `Item "${item.name}" (${file.path}) imports "${specifier}" without a matching local helper.`,
        );
      }
    }
    const imported = importedPackages(shimSource);
    importsByItem.set(item.name, [
      ...(importsByItem.get(item.name) ?? []),
      ...imported,
    ]);
    const declared = new Set((item.dependencies ?? []).map(dependencyName));
    const undeclared = imported.filter(
      (name) => name !== NEXT_PACKAGE && !declared.has(name),
    );
    if (undeclared.length > 0) {
      errors.push(
        `Shim "${file.path}" imports ${undeclared.join(", ")}, but item ` +
          `"${item.name}" does not list it in "dependencies". Run ` +
          `\`pnpm -F @vllnt/ui-registry registry:build\` to recompute them.`,
      );
    }
    const missing = targetExports
      ? missingUiExports(shimSource, targetExports)
      : [];
    if (missing.length > 0) {
      errors.push(
        `Item "${item.name}" (${file.path}) imports ${missing.join(", ")}, ` +
          `which ${UI_PACKAGE}@${range} does not export. Regenerate the shim ` +
          `or use APIs exported by the declared package.`,
      );
    }
  }
  const missingRules = range
    ? missingItemUiPresetRules(sources, range, item.name)
    : [];
  if (missingRules.length > 0) {
    errors.push(
      `Item "${item.name}" requires preset rules ${missingRules.join(", ")}, ` +
        `which ${UI_PACKAGE}@${range} does not provide. Regenerate the shim.`,
    );
  }
}

errors.push(...nextImportErrors(importsByItem));

const nativeManifest = new Map(
  nativeRegistry.components.map((component) => [component.name, component]),
);
if (nativeManifest.size !== nativeRegistry.components.length) {
  errors.push("Native manifest contains duplicate component names.");
}
if (
  (nativeRegistry.availability === "package") !==
  nativeRegistry.installation.available
) {
  errors.push("Native availability and installation status disagree.");
}

const nativeItems = registry.items.filter((item) =>
  item.platforms?.includes("native"),
);
for (const item of nativeItems) {
  const nativeComponent = nativeManifest.get(item.name);
  if (
    nativeComponent?.compatibility !== item.native?.compatibility ||
    nativeComponent?.source !== item.native?.source
  ) {
    errors.push(
      `Item "${item.name}" has drifted from packages/ui-native/registry.json.`,
    );
  }
  if (
    nativeComponent &&
    !existsSync(join(repoRoot, "packages/ui-native", nativeComponent.source))
  ) {
    errors.push(`Native source for "${item.name}" does not exist.`);
  }
}
const nativeOnlyNames = readNativeOnlyNames(repoRoot);
for (const name of nativeManifest.keys()) {
  if (nativeOnlyNames.has(name)) continue;
  if (!nativeItems.some((item) => item.name === name)) {
    errors.push(`Native manifest component "${name}" is absent from registry metadata.`);
  }
}

if (!existsSync(registryJsonPath)) {
  errors.push("registry.json not found.");
}

if (errors.length > 0) {
  console.error(`Registry integrity check failed (${errors.length}):\n`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log(
  `Registry integrity OK: ${registry.items.length} items, install targets ${[...depVersions].sort().join(", ")}.`,
);
