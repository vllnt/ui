/**
 * Checks that every bare deep import in the built `dist/` (an import of a file
 * inside a dependency, such as `react-syntax-highlighter/dist/esm/prism.js`)
 * resolves to a file under Node ESM, and that no `.css` import is left.
 *
 * Bundlers add missing `.js` extensions and resolve directory indexes; Node
 * ESM does neither for packages without an `exports` map. tsup.config.ts
 * rewrites the deep specifiers it knows to full paths, and this check fails
 * when a new deep import is missing from that list, before Node-based
 * consumers (SSR, test runners) hit ERR_MODULE_NOT_FOUND.
 *
 * Only packages in `dependencies` are resolved on disk: optional peers such as
 * `next` may be absent where the package gets built. `next` has no `exports`
 * map, so `next/link` only resolves as the file `next/link.js`; its imports are
 * checked by name and must end in `.js`.
 *
 * Node ESM cannot load a `.css` file at all, and the Pages Router loads the
 * package through Node on the server. A component that needs a dependency's
 * stylesheet imports it in its source; one of the package's CSS files lists it
 * with `@import` (flow-diagram.css for FlowDiagram), and tsup.config.ts drops
 * that import from dist. This check fails on any `.css` import left in dist,
 * and on an `@import` in those files that names a package outside
 * `dependencies` or a file that does not resolve.
 *
 * Each optional adapter stays isolated throughout the published import graph,
 * including shared chunks and declarations. Ordinary exports cannot reach AI
 * SDK, the core agent entry, 3D packages or either adapter.
 *
 * Every bare import in dist must also name a package an app gets with @vllnt/ui: one in
 * `dependencies` or `peerDependencies`, or a Node builtin. A devDependency (for example
 * `@vllnt/ui-core`, which only type tests and component definitions use) is not installed
 * with the package, so a dist file that imports one breaks the app that loads it.
 *
 * Usage: pnpm -F @vllnt/ui check:dist-imports   (run `pnpm -F @vllnt/ui build` first)
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { builtinModules } from "node:module";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import ts from "typescript";

const packageDirectory = resolve(import.meta.dirname, "..");
const distributionDirectory = join(packageDirectory, "dist");
const manifest = JSON.parse(
  readFileSync(join(packageDirectory, "package.json"), "utf8"),
);
const { dependencies = {}, peerDependencies = {} } = manifest;
const installedWithPackage = new Set([
  ...Object.keys(dependencies),
  ...Object.keys(peerDependencies),
  ...builtinModules,
]);
const specifierPattern = /\b(?:from|import)\s*(?:\(\s*)?(["'])([^"']+)\1/g;
const stylesheetImportPattern = /^@import\s+["']([^"']+\.css)["']/gm;

function packageNameOf(specifier) {
  const nameLength = specifier.startsWith("@") ? 2 : 1;
  return specifier.split("/").slice(0, nameLength).join("/");
}

function deepDependencyImport(specifier) {
  if (/^(?:\.|\/|node:)/.test(specifier)) return undefined;
  const packageName = packageNameOf(specifier);
  const isDeep = specifier !== packageName;
  return isDeep && packageName in dependencies ? packageName : undefined;
}

/** The package a bare import names when an app that installs @vllnt/ui would not have it. */
function uninstalledPackage(specifier) {
  // The specifier pattern also matches `from "…"` inside string literals in dist, so only
  // a specifier shaped like an npm package name (optionally with a subpath) counts.
  if (!/^(?:@[a-z\d][\w.-]*\/)?[a-z\d][\w.-]*(?:\/\S*)?$/.test(specifier))
    return undefined;
  const packageName = packageNameOf(specifier);
  return installedWithPackage.has(packageName) ? undefined : packageName;
}

function isNextImport(specifier) {
  return specifier === "next" || specifier.startsWith("next/");
}

function isStylesheet(specifier) {
  return specifier.endsWith(".css");
}

function resolvesToFile(specifier) {
  try {
    const path = fileURLToPath(import.meta.resolve(specifier));
    return existsSync(path) && statSync(path).isFile();
  } catch {
    return false;
  }
}

/** Why a specifier in dist fails under Node ESM, or `undefined` when it is fine. */
function problemInDist(specifier) {
  if (isStylesheet(specifier)) {
    return "is a stylesheet, which Node ESM cannot load. Add it with @import to styles.css or flow-diagram.css (a new CSS file goes in the lists in tsup.config.ts and this check); the build then drops it from dist.";
  }
  if (isNextImport(specifier)) {
    if (specifier === "next") return undefined;
    return /\.[cm]?js$/.test(specifier)
      ? undefined
      : "has no .js extension, which Node ESM needs for next (it has no exports map). Add the path with .js to dependencyDeepSpecifiers in tsup.config.ts.";
  }
  return resolvesToFile(specifier)
    ? undefined
    : "does not resolve to a file under Node ESM. Add the fully specified path (e.g. with .js) to dependencyDeepSpecifiers in tsup.config.ts.";
}

/** Why an `@import` in a shipped CSS file would break an app, or `undefined` when it is fine. */
function problemInStyles(specifier) {
  if (!(packageNameOf(specifier) in dependencies)) {
    return `is not in dependencies, so an app that installs @vllnt/ui would not have ${packageNameOf(specifier)}.`;
  }
  return resolvesToFile(specifier) ? undefined : "does not resolve to a file.";
}

/** Module imports and path references, excluding comments that only describe imports. */
function moduleSpecifiers(file) {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
  );
  const specifiers = new Set(
    source.referencedFiles.map(({ fileName }) =>
      isAbsolute(fileName) ? fileName : `./${fileName}`,
    ),
  );
  for (const { fileName } of source.typeReferenceDirectives) {
    specifiers.add(fileName);
  }
  function visit(node) {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      specifiers.add(node.moduleSpecifier.text);
    } else if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) &&
          node.expression.text === "require")) &&
      node.arguments[0] &&
      ts.isStringLiteralLike(node.arguments[0])
    ) {
      specifiers.add(node.arguments[0].text);
    } else if (
      ts.isExternalModuleReference(node) &&
      node.expression &&
      ts.isStringLiteral(node.expression)
    ) {
      specifiers.add(node.expression.text);
    } else if (
      ts.isImportTypeNode(node) &&
      ts.isLiteralTypeNode(node.argument) &&
      ts.isStringLiteral(node.argument.literal)
    ) {
      specifiers.add(node.argument.literal.text);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return [...specifiers];
}

/** Every condition of a published export, including wildcard component entries. */
function exportFiles(value, files, wildcard) {
  if (typeof value !== "string") {
    return Object.values(value ?? {}).flatMap((target) =>
      exportFiles(target, files, wildcard),
    );
  }
  const target = resolve(
    packageDirectory,
    wildcard === undefined ? value : value.replaceAll("*", wildcard),
  );
  if (!target.includes("*")) return files.has(target) ? [target] : [];
  const [prefix, suffix] = target.split("*");
  return [...files.keys()].filter(
    (file) => file.startsWith(prefix) && file.endsWith(suffix),
  );
}

/** Trace all published entries except the adapter that owns this dependency. */
function isolationFailures(files, adapter, isRestricted) {
  const exports = manifest.publishConfig?.exports ?? manifest.exports;
  const adapterFiles = new Set(exportFiles(exports[adapter], files));
  const nextAdapterHint = adapter === "./adapters/next"
    ? " Use the adapter from src/lib/ui-adapter.tsx instead."
    : "";
  const pending = Object.entries(exports)
    .filter(([name]) => name !== adapter)
    .flatMap(([, value]) => exportFiles(value, files));
  const visited = new Set();
  const failures = [];
  while (pending.length > 0) {
    const file = pending.pop();
    if (visited.has(file)) continue;
    visited.add(file);
    if (adapterFiles.has(file)) {
      failures.push({
        file: relative(packageDirectory, file),
        label: adapter,
        problem: "is an opt-in adapter reached by another package export.",
        specifier: adapter,
      });
    }
    for (const specifier of files.get(file) ?? []) {
      if (isRestricted(specifier)) {
        failures.push({
          file: relative(packageDirectory, file),
          label: specifier,
          problem: `is reachable from a package export other than ${adapter}.${nextAdapterHint}`,
          specifier,
        });
      } else if (specifier.startsWith(".") || isAbsolute(specifier)) {
        if (/[?#%]/.test(specifier)) {
          failures.push({
            file: relative(packageDirectory, file),
            label: specifier,
            problem: `unsupported specifier form, fails closed.${nextAdapterHint}`,
            specifier,
          });
          continue;
        }
        const target = resolve(dirname(file), specifier);
        const isDeclaration = /\.d\.[cm]?ts$/.test(file);
        const extensions = [
          ...(isDeclaration ? [".d.ts", ".d.mts", ".d.cts"] : []),
          ".js",
          ".mjs",
          ".cjs",
        ];
        const candidates = [
          ...(isDeclaration ? [target.replace(/\.([cm]?)js$/, ".d.$1ts")] : []),
          target,
          ...extensions.flatMap((extension) => [
            `${target}${extension}`,
            join(target, `index${extension}`),
          ]),
        ];
        // Fail closed: visit every candidate, including dotted stems and shadowed files.
        pending.push(...candidates.filter((candidate) => files.has(candidate)));
      } else if (packageNameOf(specifier) === manifest.name) {
        const subpath = specifier.slice(manifest.name.length + 1);
        pending.push(
          ...exportFiles(
            subpath
              ? exports[`./${subpath}`] ?? exports["./*"]
              : exports["."],
            files,
            subpath || undefined,
          ),
        );
      }
    }
  }
  return failures;
}

if (!existsSync(distributionDirectory)) {
  console.error(
    `Missing ${distributionDirectory}. Run \`pnpm -F @vllnt/ui build\` first.`,
  );
  process.exit(1);
}

const builtModules = new Map(
  readdirSync(distributionDirectory, { recursive: true })
    .map((entry) => join(distributionDirectory, String(entry)))
    .filter((file) => /\.(?:[cm]?js|d\.[cm]?ts)$/.test(file))
    .map((file) => [file, moduleSpecifiers(file)]),
);

const importers = new Map();
const uninstalled = new Map();
for (const entry of readdirSync(distributionDirectory, { recursive: true })) {
  const file = join(distributionDirectory, String(entry));
  if (!file.endsWith(".js")) continue;
  for (const [, , specifier] of readFileSync(file, "utf8").matchAll(
    specifierPattern,
  )) {
    const packageName = uninstalledPackage(specifier);
    if (packageName && !uninstalled.has(packageName)) {
      uninstalled.set(packageName, relative(packageDirectory, file));
    }
    if (
      (isStylesheet(specifier) ||
        isNextImport(specifier) ||
        deepDependencyImport(specifier)) &&
      !importers.has(specifier)
    ) {
      importers.set(specifier, relative(packageDirectory, file));
    }
  }
}

const stylesheets = ["styles.css", "flow-diagram.css"].flatMap((file) =>
  [
    ...readFileSync(join(packageDirectory, file), "utf8").matchAll(
      stylesheetImportPattern,
    ),
  ].map(([, specifier]) => ({ file, specifier })),
);

const results = [
  ...isolationFailures(builtModules, "./adapters/next", isNextImport),
  ...isolationFailures(builtModules, "./adapters/ai-sdk", (specifier) =>
    ["ai", "@ai-sdk/react", "@vllnt/ui-core", "three", "@react-three/fiber"].includes(packageNameOf(specifier)),
  ),
  ...[...importers].map(([specifier, file]) => ({
    file,
    label: specifier,
    problem: problemInDist(specifier),
    specifier,
  })),
  ...[...uninstalled].map(([packageName, file]) => ({
    file,
    label: `package ${packageName}`,
    problem:
      "is not in dependencies or peerDependencies, so an app that installs @vllnt/ui would not have it. Keep dev-only modules out of the tsup entry, or add the package to dependencies.",
    specifier: packageName,
  })),
  ...stylesheets.map(({ file, specifier }) => ({
    file,
    label: `@import ${specifier}`,
    problem: problemInStyles(specifier),
    specifier,
  })),
].sort((a, b) => a.label.localeCompare(b.label));

for (const { label, problem } of results) {
  console.log(`${problem ? "FAIL" : "ok  "}  ${label}`);
}

const failures = results.filter((result) => result.problem);
if (failures.length > 0) {
  for (const { file, problem, specifier } of failures) {
    console.error(`${file}: "${specifier}" ${problem}`);
  }
  process.exit(1);
}

console.log(
  `All ${importers.size} deep dependency imports resolve, every bare import is a dependency, peer or Node builtin, Next.js and AI SDK adapters are isolated from other JS and declaration exports, no .css import is left in dist, and all ${stylesheets.length} @import(s) in the shipped CSS files resolve.`,
);
