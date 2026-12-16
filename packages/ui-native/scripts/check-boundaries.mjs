import { readdir, readFile } from "node:fs/promises";
import { extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const sourceRoot = fileURLToPath(new URL("../src/", import.meta.url));
const bannedImports = [
  "@radix-ui/",
  "@vllnt/ui\"",
  "@vllnt/ui'",
  "@vllnt/ui/",
  "nativewind",
  "next/",
  "react-dom",
  "tailwindcss",
];
/**
 * Packages that need a 3D or SVG renderer. A phone app installs none of them,
 * and `@vllnt/ui-3d` and `SceneList` exist so it does not have to. They are
 * matched on import specifiers, not on text, so a comment may name one.
 */
const bannedPackages = ["@react-three", "react-native-svg", "three"];
// `from "x"`, `import "x"`, `import("x")`, `import.meta.resolve("x")`, `require("x")` and
// `require.resolve("x")`, then the call forms with a template literal. A `from` never takes a
// backtick: Markdown code in a comment would match it.
const specifierPatterns = [
  /(?:\bfrom\s*|\bimport\s*\(?\s*|\bimport\.meta\.resolve\s*\(\s*|\brequire(?:\.resolve)?\s*\(\s*)(["'])([^"']+)\1/g,
  /\b(?:import(?:\.meta\.resolve)?|require(?:\.resolve)?)\s*\(\s*`([^`]*)`/g,
];

/**
 * Whether a specifier names a banned package. A template with `${}` counts only when its fixed
 * start already names one with the slash, as `three/${x}` does. `three${x}` could be any package
 * that starts with those letters, so it passes.
 */
function namesBannedPackage(specifier) {
  const [fixed, ...interpolations] = specifier.split("${");
  return bannedPackages.some(
    (name) =>
      fixed.startsWith(`${name}/`) ||
      (interpolations.length === 0 && fixed === name),
  );
}

function bannedPackageImports(source) {
  return specifierPatterns
    .flatMap((pattern) => [...source.matchAll(pattern)])
    .map((match) => match.at(-1)) // the specifier is the last group of either pattern
    .filter(namesBannedPackage);
}

async function sourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((entry) => {
      const path = join(directory, entry.name);
      return entry.isDirectory() ? sourceFiles(path) : [path];
    }),
  );
  return nested.flat().filter((path) => [".ts", ".tsx"].includes(extname(path)));
}

const shippedFiles = (await sourceFiles(sourceRoot)).filter(
  (path) => !path.endsWith(".test.ts") && !path.endsWith(".test.tsx"),
);
const sources = await Promise.all(shippedFiles.map((path) => readFile(path, "utf8")));
const errors = shippedFiles.flatMap((path, index) => [
  ...bannedImports
    .filter((bannedImport) => sources[index].includes(bannedImport))
    .map((bannedImport) => `${relative(sourceRoot, path)} imports ${bannedImport}`),
  ...bannedPackageImports(sources[index]).map(
    (specifier) => `${relative(sourceRoot, path)} imports ${specifier}`,
  ),
]);

if (errors.length > 0) {
  console.error("Native renderer boundary check failed:");
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log("Native renderer boundary check passed.");
