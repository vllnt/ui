/**
 * Inline real component source from `@vllnt/ui` package into registry shim files.
 *
 * Why: shadcn-CLI installs (`pnpm dlx shadcn@latest add https://<host>/r/<x>.json`)
 * must produce working standalone code in any React codebase. The previous shim
 * pattern (`export * from "@vllnt/ui"`) re-exported everything but stripped the
 * leaf component's source, so consumers couldn't customize. Pure copy-paste with
 * sibling components inlined would bloat the consumer project across 200+ files.
 *
 * Hybrid approach:
 *   - Leaf component source is inlined (consumers can customize the actual file)
 *   - Siblings and hooks resolve through `@vllnt/ui`. Small lib modules are
 *     copied next to the installed file when stable lacks an imported export.
 *     Items that still need newer exports request the canary dist-tag.
 *
 * Rewrites applied to each component source (at any `../` depth):
 *   - `from "../../../lib/variants"`              → `from "class-variance-authority"`,
 *     added to the item's `dependencies`: the package ships its own `cva`, an
 *     installed file uses the real one, and `variants.test.ts` proves they agree
 *   - `import { named } from "../../../lib/named"` → dropped, and the helper
 *     (`lib/named.ts`) is appended to the shim as a local function: `named` is
 *     internal, so the installed file carries its own copy
 *   - `from "../../../lib/utils"`                 → `from "@vllnt/ui"`
 *   - `from "../../../lib/use-X"`                 → `from "@vllnt/ui"`
 *   - `from "../<sibling>/<sibling>"`             → `from "@vllnt/ui"`
 *   - `from "../../<level>/<sibling>/<sibling>"`  → `from "@vllnt/ui"`
 *   - `from "../<sibling>"`                       → `from "@vllnt/ui"`
 *   - `import("../<sibling>")` and `import("./<helper>")` → `import("@vllnt/ui")`,
 *     only for the components in ALLOWED_DYNAMIC_RELATIVE_IMPORTS; any other
 *     relative `import()` throws (a lazy chunk must import a package specifier)
 *   - `import { A } from "./<helper>"`            → `from "@vllnt/ui"` when every
 *     binding is a public export
 *   - Private shell modules are copied with the items that import them.
 *   - `import { recipe } from "./<name>.recipe"`  → replaced by the recipe
 *     module's text: a style recipe is plain data with no imports, and the
 *     installed file carries its classes so the consumer can edit them
 *
 * Component folders are found by name through `lib/component-directory.ts`
 * (`packages/ui/src/components/<level>/<name>/`).
 *
 * `registryDependencies` is set to `[]` for each component (no transitive registry
 * pulls — `@vllnt/ui` covers all internals). The npm `dependencies` field lists
 * `@vllnt/ui` and every other package the item's files import, at the range
 * packages/ui/package.json declares (see lib/item-dependencies.ts): with pnpm,
 * a dependency of `@vllnt/ui` such as `@ui-sdk/react` does not resolve from the
 * app, so the shadcn CLI must install it.
 *
 * Wire into the build: `pnpm registry:build` runs this before `shadcn build`.
 */

import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import {
  COMPONENT_LEVELS,
  findComponentDirectory,
} from "../lib/component-directory";
import { assertNoDynamicRelativeImports } from "../lib/dynamic-relative-imports";
import { inlineRecipe } from "../lib/inline-recipe";
import {
  type DeclaredVersions,
  itemDependencies,
  itemTypesDependencies,
} from "../lib/item-dependencies";
import { readNativeOnlyNames } from "../lib/native-only";
import { collectPublicExports } from "../lib/public-exports";
import {
  inlineLibraryHelpers,
  REGISTRY_HELPER_DIR,
} from "./inline-library-helpers";
import type {
  A11ySchema,
  NativeRegistry,
  PropDefinition,
  Registry,
  Stability,
  UsageExample,
} from "./registry-types";
import {
  alignSiteShellUiChannel,
  missingUiExports,
  missingItemUiPresetRules,
  readPublishedExports,
  UI_CANARY_DEPENDENCY,
  UI_PACKAGE as PACKAGE_NAME,
} from "./registry-ui-exports";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(scriptDir, "../../..");
const registryJsonPath = join(repoRoot, "apps/registry/registry.json");
const nativeRegistryPath = join(repoRoot, "packages/ui-native/registry.json");
const componentsRoot = join(repoRoot, "packages/ui/src/components");
const shimsRoot = join(repoRoot, "apps/registry/registry/default");
const registryRoot = join(repoRoot, "apps/registry");
const declaredVersions = JSON.parse(
  readFileSync(join(repoRoot, "packages/ui/package.json"), "utf8"),
) as DeclaredVersions;

const VARIANTS_PACKAGE = "class-variance-authority";
const NAMED_IMPORT_PATTERN =
  /^import\s*\{\s*named\s*\}\s*from\s*["'](?:\.\.\/)+lib\/named["'];?[ \t]*\r?\n/m;

// Dynamic relative imports the rewrite resolves correctly, by component: the
// target is a module whose public export is read by name (FlowDiagramContent).
// Any other relative `import()` fails the build, see lib/dynamic-relative-imports.
const ALLOWED_DYNAMIC_RELATIVE_IMPORTS = new Map<string, ReadonlySet<string>>([
  ["flow-diagram", new Set(["./flow-diagram-content"])],
]);

const RESERVED_REGISTRY_NAMES = new Set([
  "utils",
  "types",
  "use-debounce",
  "use-horizontal-scroll",
  "use-mounted",
]);

type ComponentMeta = {
  stability?: Stability;
  replacedBy?: string;
  a11y?: A11ySchema;
};

// Advance the baseline and refresh its export snapshot after publishing a stable release.
const PUBLISHED_VERSION = "0.5.0";
const publishedExports = readPublishedExports(PUBLISHED_VERSION);
const stableUpgradeTarget = `${PACKAGE_NAME}@^${PUBLISHED_VERSION}`;
const stableInstallDocs =
  `Requires ${PACKAGE_NAME} ${PUBLISHED_VERSION} or newer. ` +
  `If your app is older, run npm install ${stableUpgradeTarget} or pnpm add ${stableUpgradeTarget}.`;

// The stable export exists, but its signature lacks an option the shim uses.
const STABLE_TYPE_GAPS = new Map<string, { version: string; reason: string }>([
  [
    "data-ring",
    { version: "0.5.0", reason: 'ThresholdRing role="meter" with a value' },
  ],
]);

const readComponentMeta = (directory: string): ComponentMeta => {
  const metaPath = join(directory, "meta.json");
  if (!existsSync(metaPath)) return {};
  try {
    return JSON.parse(readFileSync(metaPath, "utf8")) as ComponentMeta;
  } catch {
    return {};
  }
};

const readComponentExamples = (directory: string): UsageExample[] => {
  const examplesPath = join(directory, "examples.json");
  if (!existsSync(examplesPath)) return [];
  try {
    const raw = JSON.parse(readFileSync(examplesPath, "utf8")) as unknown;
    if (!Array.isArray(raw)) return [];
    return raw.filter(
      (entry): entry is UsageExample =>
        typeof entry === "object" &&
        entry !== null &&
        typeof (entry as UsageExample).title === "string" &&
        typeof (entry as UsageExample).code === "string",
    );
  } catch {
    return [];
  }
};

const readComponentProps = (directory: string): PropDefinition[] => {
  const propsPath = join(directory, "props.json");
  if (!existsSync(propsPath)) return [];
  try {
    const raw = JSON.parse(readFileSync(propsPath, "utf8")) as unknown;
    if (!Array.isArray(raw)) return [];
    return raw.filter(
      (entry): entry is PropDefinition =>
        typeof entry === "object" &&
        entry !== null &&
        typeof (entry as PropDefinition).name === "string" &&
        typeof (entry as PropDefinition).type === "string",
    );
  } catch {
    return [];
  }
};

/** The component's folder and its canonical `<name>.tsx`, when both exist. */
const findComponentSource = (
  name: string,
): { directory: string; path: string } | undefined => {
  const directory = findComponentDirectory(componentsRoot, name);
  if (!directory) return undefined;
  const path = join(directory, `${name}.tsx`);
  return existsSync(path) ? { directory, path } : undefined;
};

/**
 * A sibling component path at any depth: `../<name>[/<file>]` within a level
 * folder, `../../<level>/<name>[/<file>]` across levels.
 */
const SIBLING_PATH =
  `(?:\\.\\.\\/)+(?:(?:${COMPONENT_LEVELS.join("|")})\\/)?` +
  `[a-z][a-z0-9-]*(?:\\/[a-z][a-z0-9-]*)?`;
const SIBLING_IMPORT_PATTERN = new RegExp(
  `from\\s+["']${SIBLING_PATH}["']`,
  "g",
);
const DYNAMIC_SIBLING_IMPORT_PATTERN = new RegExp(
  `import\\(\\s*["']${SIBLING_PATH}["']\\s*\\)`,
  "g",
);
const DYNAMIC_SAME_FOLDER_IMPORT_PATTERN =
  /import\(\s*["']\.\/[a-z][a-z0-9-]*["']\s*\)/g;

const packageEntry = join(repoRoot, "packages/ui/src/index.ts");

const publicExports = collectPublicExports(packageEntry);

// Copy private shell modules without exposing them in the package API. shadcn
// installs these files by basename, so both headers share the same helpers.
const copiedShellModules = new Map(
  Object.entries({
    "lib/shell-health": "vllnt-shell-health.ts",
    "lib/shell-link": "vllnt-shell-link.ts",
    "lib/shell-material": "vllnt-shell-material.ts",
    "components/organisms/site-header/menu-hooks":
      "vllnt-site-header-menu-hooks.ts",
    "components/organisms/site-header/nav-parts":
      "vllnt-site-header-nav-parts.tsx",
    "components/organisms/site-header/network-list":
      "vllnt-site-header-network-list.tsx",
    "components/organisms/site-header/network-panel":
      "vllnt-site-header-network-panel.tsx",
    "components/organisms/site-header/network-switcher":
      "vllnt-site-header-network-switcher.tsx",
    "components/organisms/site-header-static/popover":
      "vllnt-site-header-static-popover.ts",
  }).map(([source, file]) => [join(repoRoot, "packages/ui/src", source), file]),
);

/**
 * Imports from same-folder modules resolve through public APIs or through
 * the explicitly copied shell modules.
 */
const rewriteSameFolderImports = (source: string, directory: string): string =>
  source.replace(
    /import\s+(type\s+)?\{([^}]*)\}\s+from\s+["'](\.\/[a-z][a-z0-9-]*)["']/g,
    (
      statement,
      typeOnly: string | undefined,
      list: string,
      specifier: string,
    ) => {
      if (copiedShellModules.has(join(directory, specifier))) return statement;
      const imported = list
        .split(",")
        .map((entry) => entry.replace(/^\s*type\s+/, "").trim())
        .filter(Boolean)
        .map((binding) => binding.split(/\s+as\s+/)[0]?.trim() ?? "");
      return imported.every((name) => publicExports.has(name))
        ? `import ${typeOnly ?? ""}{${list}} from "${PACKAGE_NAME}"`
        : statement;
    },
  );

/**
 * The text of `lib/named.ts` as a local declaration: without its doc comment
 * and its `export` keywords. One source for the package and for every shim.
 */
const namedDefinition = readFileSync(
  join(repoRoot, "packages/ui/src/lib/named.ts"),
  "utf8",
)
  .replace(/^\/\*\*[\s\S]*?\*\/\s*/, "")
  .replace(/^export function/gm, "function")
  .trimEnd();

const inlineNamed = (code: string): string => {
  if (!NAMED_IMPORT_PATTERN.test(code)) {
    return code;
  }
  if (/\b(?:function|const|let|var)\s+named\b/.test(code)) {
    throw new Error("A component source declares `named` next to importing it");
  }
  return `${code.replace(NAMED_IMPORT_PATTERN, "").trimEnd()}\n\n${namedDefinition}\n`;
};

const rewriteImports = (
  source: string,
  directory: string,
  copiedFiles: Map<string, string>,
): string => {
  // `lib/variants` goes first: the public barrel does not export `cva`.
  let code = inlineRecipe(inlineNamed(source), (fileName) =>
    readFileSync(join(directory, fileName), "utf8"),
  ).replace(
    /from\s+["'](?:\.\.\/)+lib\/variants["']/g,
    `from "${VARIANTS_PACKAGE}"`,
  );

  code = rewriteSameFolderImports(code, directory).replace(
    /from\s+["'](\.{1,2}\/[^"']+)["']/g,
    (statement, specifier: string) => {
      const sourcePath = join(directory, specifier);
      const file = copiedShellModules.get(sourcePath);
      if (!file) return statement;

      const extension = extname(file);
      const target = `${REGISTRY_HELPER_DIR}/${file}`;
      if (!copiedFiles.has(target)) {
        const path = sourcePath + extension;
        const helper = readFileSync(path, "utf8");
        assertNoDynamicRelativeImports(helper, relative(repoRoot, path));
        copiedFiles.set(target, helper);
        copiedFiles.set(
          target,
          rewriteImports(helper, dirname(path), copiedFiles),
        );
      }
      return `from "./${file.slice(0, -extension.length)}"`;
    },
  );
  const helpers = inlineLibraryHelpers(
    code,
    join(repoRoot, "packages/ui/src/lib"),
    publishedExports,
  );

  // `../../../lib/<module>` → `@vllnt/ui`. Matches any single-segment kebab-case
  // lib module (utils, types, theme-presets, use-*, …) at any depth. The rewrite
  // is only safe for bindings the public barrel (packages/ui/src/index.ts)
  // exports; `registry:integrity` fails when a shim imports anything else.
  code = helpers.code.replace(
    /from\s+["'](?:\.\.\/)+lib\/[a-z][a-z0-9-]*["']/g,
    `from "${PACKAGE_NAME}"`,
  );

  // `../<sibling>/<file>`, `../../<level>/<sibling>/<file>`, `../<sibling>`
  // → `@vllnt/ui`
  code = code.replace(SIBLING_IMPORT_PATTERN, `from "${PACKAGE_NAME}"`);

  // Dynamic `import("<sibling path>")` and `import("./<helper>")` → `import("@vllnt/ui")`
  code = code.replace(DYNAMIC_SIBLING_IMPORT_PATTERN, `import("${PACKAGE_NAME}")`);
  code = code.replace(
    DYNAMIC_SAME_FOLDER_IMPORT_PATTERN,
    `import("${PACKAGE_NAME}")`,
  );

  for (const [path, content] of helpers.files) copiedFiles.set(path, content);
  return code;
};

const registry = JSON.parse(readFileSync(registryJsonPath, "utf8")) as Registry;
const nativeRegistry = JSON.parse(
  readFileSync(nativeRegistryPath, "utf8"),
) as NativeRegistry;
const nativeComponents = new Map(
  nativeRegistry.components.map((component) => [component.name, component]),
);

let processed = 0;
let skipped = 0;
const helpersByShim = new Map<string, string[]>();
const helperFiles = new Map<string, string>();

for (const item of registry.items) {
  if (RESERVED_REGISTRY_NAMES.has(item.name)) {
    // Lib/hook entries from a previous run — drop them (now redundant with @vllnt/ui)
    continue;
  }

  const nativeComponent = nativeComponents.get(item.name);
  item.platforms = nativeComponent ? ["web", "native"] : ["web"];
  if (nativeComponent) {
    item.native = {
      availability: nativeRegistry.availability,
      channel: nativeRegistry.channel,
      compatibility: nativeComponent.compatibility,
      package: nativeRegistry.package,
      source: nativeComponent.source,
      status: nativeRegistry.status,
    };
  } else {
    delete item.native;
  }

  const source = findComponentSource(item.name);
  if (!source) {
    // No canonical `<name>/<name>.tsx` to inline (e.g. bar/line/area-chart are
    // exported from a shared chart module with a hand-maintained shim).
    // Still stamp the version. Dependencies are set below.
    item.version = PUBLISHED_VERSION;
    skipped += 1;
    continue;
  }

  const sourceCode = readFileSync(source.path, "utf8");
  assertNoDynamicRelativeImports(
    sourceCode,
    relative(repoRoot, source.path),
    ALLOWED_DYNAMIC_RELATIVE_IMPORTS.get(item.name),
  );
  const files = new Map<string, string>();
  const code = rewriteImports(sourceCode, source.directory, files);

  // Write rewritten source to shim path
  const shimDir = join(shimsRoot, item.name);
  if (!existsSync(shimDir)) {
    mkdirSync(shimDir, { recursive: true });
  }
  const shimPath = join(shimDir, `${item.name}.tsx`);
  writeFileSync(shimPath, code);
  helpersByShim.set(relative(registryRoot, shimPath), [...files.keys()]);
  for (const [path, content] of files) helperFiles.set(path, content);

  // No transitive registry pulls — @vllnt/ui covers all internals
  item.registryDependencies = [];

  // Stamp version + stability per the registry item schema (see #253).
  // Defaults to the published @vllnt/ui version + "stable"; per-component
  // overrides come from packages/ui/src/components/<level>/<name>/meta.json if present.
  const meta = readComponentMeta(source.directory);
  item.version = PUBLISHED_VERSION;
  item.stability = meta.stability ?? "stable";
  if (item.stability === "deprecated") {
    if (meta.replacedBy) {
      item.replacedBy = meta.replacedBy;
    }
  } else {
    delete item.replacedBy;
  }

  // Stamp a11y schema (see #255) — agents generating UI need to know the
  // keyboard model, ARIA roles, and focus expectations of each component.
  if (meta.a11y) {
    item.a11y = meta.a11y;
  } else {
    delete item.a11y;
  }

  // Stamp inline usage examples (see #254) — agents see how to use the
  // component without scraping Storybook iframes. Source: optional
  // packages/ui/src/components/<level>/<name>/examples.json. Schema:
  // [{ title, description?, code, framework?, storyId? }].
  const examples = readComponentExamples(source.directory);
  if (examples.length > 0) {
    item.examples = examples;
  } else {
    delete item.examples;
  }

  // Stamp prop definitions (see #242) — agents reading /r/<name>.json
  // see the public API surface in TSDoc-shaped JSON. Source: optional
  // packages/ui/src/components/<level>/<name>/props.json. Schema:
  // [{ name, type, required?, defaultValue?, description?, deprecated? }].
  // Auto-extraction from TS source is a future follow-up; props.json is
  // the contract for now.
  const props = readComponentProps(source.directory);
  if (props.length > 0) {
    item.props = props;
  } else {
    delete item.props;
  }

  processed += 1;
}

const helperDirectory = join(registryRoot, REGISTRY_HELPER_DIR);
rmSync(helperDirectory, { recursive: true, force: true });
if (helperFiles.size > 0) mkdirSync(helperDirectory, { recursive: true });
for (const [path, content] of helperFiles) {
  writeFileSync(join(registryRoot, path), content);
}

// Compute helper files and npm dependencies after writing every shim because
// an item may install another item's file.
let canaryItems = 0;
for (const item of registry.items) {
  if (RESERVED_REGISTRY_NAMES.has(item.name)) continue;
  const components = item.files.filter(
    (file) => !file.path.startsWith(`${REGISTRY_HELPER_DIR}/`),
  );
  const helpers = new Set(
    components.flatMap((file) => helpersByShim.get(file.path) ?? []),
  );
  item.files = [
    ...components,
    // shadcn puts registry:component files together by basename, so these
    // imports continue to resolve when consumers customize their aliases.
    ...[...helpers]
      .sort()
      .map((path) => ({ path, type: "registry:component" })),
  ];
  const sourcesByPath = new Map(
    item.files.map(({ path }) => [
      path,
      readFileSync(join(registryRoot, path), "utf8"),
    ]),
  );
  const sources = [...sourcesByPath.values()];
  const missingStable = [
    ...new Set(
      sources.flatMap((source) => missingUiExports(source, publishedExports)),
    ),
    ...missingItemUiPresetRules(
      sourcesByPath,
      PUBLISHED_VERSION,
      item.name,
    ).map((marker) => `preset rule ${marker}`),
  ].sort();
  const typeGap = STABLE_TYPE_GAPS.get(item.name);
  if (typeGap?.version === PUBLISHED_VERSION) missingStable.push(typeGap.reason);
  // Shadcn adds a bare name only when the consumer has no declared version.
  const uiDependency = missingStable.length
    ? UI_CANARY_DEPENDENCY
    : PACKAGE_NAME;
  if (uiDependency === UI_CANARY_DEPENDENCY) {
    const unpublished = [
      ...new Set(
        sources.flatMap((source) => missingUiExports(source, publicExports)),
      ),
    ].sort();
    if (unpublished.length > 0) {
      throw new Error(
        `Item "${item.name}" needs canary, but canary does not export ${unpublished.join(", ")}. ` +
          `Use public APIs, export the bindings, or make the helper standalone.`,
      );
    }
    canaryItems += 1;
    console.log(
      `Canary dependency for ${item.name}: ${missingStable.join(", ")}.`,
    );
  }
  item.dependencies = itemDependencies(
    sources,
    declaredVersions,
    uiDependency,
  );
  const typesDependencies = itemTypesDependencies(
    item.dependencies,
    declaredVersions,
  );
  if (typesDependencies.length > 0) {
    item.devDependencies = typesDependencies;
  } else {
    delete item.devDependencies;
  }
}

const promotedShellParts = alignSiteShellUiChannel(registry.items);
canaryItems += promotedShellParts.length;
for (const name of promotedShellParts) {
  console.log(`Canary dependency for ${name}: shared site shell channel.`);
}

// Drop reserved entries that any earlier sync run may have added
registry.items = registry.items.filter(
  (item) => !RESERVED_REGISTRY_NAMES.has(item.name),
);

for (const item of registry.items) {
  const channel = item.dependencies?.includes(UI_CANARY_DEPENDENCY)
    ? "canary"
    : "stable";
  item.meta = {
    ...item.meta,
    vllntUi: { channel, minVersion: PUBLISHED_VERSION },
  };
  if (channel === "stable") {
    item.docs = stableInstallDocs;
  } else {
    delete item.docs;
  }
}

// Clean up any lingering shim directories for the dropped names
for (const name of RESERVED_REGISTRY_NAMES) {
  const dir = join(shimsRoot, name);
  if (existsSync(dir)) {
    rmSync(dir, { recursive: true, force: true });
  }
}

const registryNames = new Set(registry.items.map((item) => item.name));
const nativeOnlyNames = readNativeOnlyNames(repoRoot);
const missingNativeComponents = nativeRegistry.components.filter(
  (component) =>
    !registryNames.has(component.name) && !nativeOnlyNames.has(component.name),
);
if (missingNativeComponents.length > 0) {
  console.error(
    `Native components missing from the web registry: ${missingNativeComponents
      .map((component) => component.name)
      .join(", ")}`,
  );
  process.exitCode = 1;
}

// Sort items alphabetically for deterministic output
registry.items.sort((a, b) => a.name.localeCompare(b.name));

// Refresh generatedAt only when the published registry version changes; normal
// deterministic rebuilds must not dirty the tree.
if (registry.version !== PUBLISHED_VERSION) {
  registry.generatedAt = new Date().toISOString();
}
registry.version = PUBLISHED_VERSION;
registry.generatedAt ??= new Date().toISOString();

// Validate: any deprecated component must declare replacedBy.
const deprecatedWithoutReplacement = registry.items.filter(
  (item) => item.stability === "deprecated" && !item.replacedBy,
);
if (deprecatedWithoutReplacement.length > 0) {
  console.error(
    `Deprecated components missing replacedBy: ${deprecatedWithoutReplacement
      .map((item) => item.name)
      .join(", ")}`,
  );
  process.exitCode = 1;
}

writeFileSync(registryJsonPath, `${JSON.stringify(registry, null, 2)}\n`);

console.log(
  `Inlined ${processed} component source files (skipped ${skipped} with no matching source).`,
);
console.log(`Used ${PACKAGE_NAME}@canary for ${canaryItems} items.`);
console.log(`Stamped version=${PUBLISHED_VERSION} on ${processed} items.`);
