/**
 * Last build step: minifies every `.js` file in `dist`, then checks the result.
 *
 * Only whitespace goes (swc with no compression and no renaming), so every
 * name stays readable for people and agents who read the package in
 * `node_modules`. Consumers' bundlers minify anyway; this only shrinks the
 * install.
 *
 * It runs after `scripts/write-subpaths.ts`, which looks for tsup's
 * unminified `export * from "./components/index.js";` line in `dist/index.js`.
 *
 * Why swc alone: esbuild's `minifyWhitespace` deletes every `/* @__PURE__ *\/`
 * annotation when it is not bundling, its `minifySyntax` drops the names of
 * function expressions (`memo(function FlowDiagram` loses `FlowDiagram`), and
 * terser keeps the annotations but moves some off their call
 * (`/* @__PURE__ *\/ return jsx(...)`). Bundlers use those annotations to drop
 * unused code, and React DevTools shows the function names.
 *
 * The build fails when, after minifying:
 * - a file has fewer `@__PURE__` annotations on a call or `new` than its source
 *   file (`src/<same path>.ts(x)`) or than before this step;
 * - a file lost a function or class name it had before;
 * - a file that started with a `"use client"` directive no longer does;
 * - Tailwind 3, with the package preset, scanning `dist` as an app does, builds
 *   a CSS selector from the unminified files that it no longer builds.
 *
 * Usage: part of `pnpm -F @vllnt/ui build`.
 */

import { existsSync } from "node:fs";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, relative, resolve } from "node:path";

import { minify, parse } from "@swc/core";
import postcss from "postcss";
import tailwindcss from "tailwindcss";

const packageDirectory = resolve(import.meta.dirname, "..");
const distributionDirectory = join(packageDirectory, "dist");
const sourceDirectory = join(packageDirectory, "src");
const require = createRequire(import.meta.url);

const annotationPattern = /\/\*\s*[#@]__PURE__\s*\*\//g;
/**
 * An annotation that still marks a call: `/* @__PURE__ *\/ a.b(` or `new`. It
 * does not mark a function expression (`function(`) or a parenthesised one.
 */
const attachedAnnotationPattern =
  /\/\*\s*[#@]__PURE__\s*\*\/\s*(?:new\b|(?!(?:async|await|class|delete|function|in|instanceof|return|typeof|void|yield)\b)[A-Za-z_$][\w$]*(?:\s*\.\s*[A-Za-z_$][\w$]*)*\s*\()/g;
const namedNodeTypes = new Set([
  "ClassDeclaration",
  "ClassExpression",
  "FunctionDeclaration",
  "FunctionExpression",
]);
const useClientPattern = /^["']use client["']/;

async function listJavaScriptFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(
    entries.map((entry) => {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) return listJavaScriptFiles(path);
      return Promise.resolve(path.endsWith(".js") ? [path] : []);
    }),
  );
  return files.flat();
}

function count(pattern, code) {
  return (code.match(pattern) ?? []).length;
}

/** Each function or class name in the code, with how often it appears. */
async function names(code) {
  const counts = new Map();
  const visit = (node) => {
    if (Array.isArray(node)) {
      for (const child of node) visit(child);
      return;
    }
    if (node === null || typeof node !== "object") return;
    const name = namedNodeTypes.has(node.type) ? node.identifier?.value : undefined;
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
    for (const child of Object.values(node)) visit(child);
  };
  visit(await parse(code, { isModule: true, syntax: "ecmascript" }));
  return counts;
}

/** The annotations in the file's source (`src/x.ts` or `.tsx`), 0 when it has none. */
async function sourceAnnotations(file) {
  const base = join(
    sourceDirectory,
    relative(distributionDirectory, file).replace(/\.js$/, ""),
  );
  const source = [".tsx", ".ts"]
    .map((extension) => `${base}${extension}`)
    .find((path) => existsSync(path));
  return source ? count(annotationPattern, await readFile(source, "utf8")) : 0;
}

async function minifyFile(file) {
  const code = await readFile(file, "utf8");
  const { code: minified } = await minify(code, {
    compress: false,
    format: { comments: "some", preserveAnnotations: true },
    mangle: false,
    module: true,
  });
  await writeFile(file, minified);

  const name = relative(packageDirectory, file);
  const problems = [];
  const required = Math.max(
    await sourceAnnotations(file),
    count(attachedAnnotationPattern, code),
  );
  const kept = count(attachedAnnotationPattern, minified);
  if (kept < required) {
    problems.push(
      `${name} keeps ${kept} of ${required} /* @__PURE__ */ annotations on a call. Bundlers need them to drop unused code: keep swc's preserveAnnotations in scripts/minify-dist.mjs and do not use esbuild's minifyWhitespace (here or in tsup.config.ts).`,
    );
  }
  const namesAfter = await names(minified);
  const lost = [...(await names(code))]
    .filter(([known, times]) => (namesAfter.get(known) ?? 0) < times)
    .map(([known]) => known);
  if (lost.length > 0) {
    problems.push(
      `${name} lost function or class names: ${lost.join(", ")}. React DevTools and stack traces show them: minify whitespace only in scripts/minify-dist.mjs (no esbuild minifySyntax, no swc compress or mangle).`,
    );
  }
  if (useClientPattern.test(code) && !useClientPattern.test(minified)) {
    problems.push(
      `${name} lost its leading "use client" directive. Next.js ignores a directive that is not first: keep the minifier from adding anything before it.`,
    );
  }
  return { after: minified, before: code, file, problems };
}

/** Files the preset's `content` excludes (`!<path>`). */
function presetExclusions(preset) {
  return new Set(
    preset.content
      .filter((pattern) => pattern.startsWith("!"))
      .map((pattern) => resolve(pattern.slice(1))),
  );
}

/** Every selector Tailwind 3 builds from these files, keyed by its at-rule. */
async function tailwindSelectors(preset, sources) {
  const result = await postcss([
    tailwindcss({
      content: sources.map((raw) => ({ extension: "js", raw })),
      presets: [preset],
    }),
  ]).process("@tailwind base;@tailwind components;@tailwind utilities;", {
    from: undefined,
  });
  const selectors = new Set();
  result.root.walkRules((rule) => {
    const parent = rule.parent?.type === "atrule" ? `@${rule.parent.params} ` : "";
    selectors.add(`${parent}${rule.selector}`);
  });
  return selectors;
}

/**
 * Apps put `dist/**\/*.js` in Tailwind's `content` (the preset does it for
 * them). Tailwind 3 reads candidate classes out of the text, and a class that
 * only matched with the whitespace around it would silently lose its CSS.
 */
async function compareTailwindSelectors(results) {
  const preset = require(join(distributionDirectory, "tailwind-preset.cjs"));
  const excluded = presetExclusions(preset);
  const scanned = results.filter(({ file }) => !excluded.has(resolve(file)));
  const before = await tailwindSelectors(
    preset,
    scanned.map((result) => result.before),
  );
  const after = await tailwindSelectors(
    preset,
    scanned.map((result) => result.after),
  );
  const missing = [...before].filter((selector) => !after.has(selector));
  const extra = [...after].filter((selector) => !before.has(selector));
  return {
    problems:
      missing.length > 0
        ? [
            `Tailwind 3 scanning minified dist no longer builds ${missing.length} selector(s): ${missing.join(" | ")}. Tailwind 3 misses some arbitrary values once the files are one line (quoted attribute values such as group-[[data-side='right']]): write the class without the quotes.`,
          ]
        : [],
    summary: `Tailwind 3 builds ${before.size} selectors from dist before minifying and all of them after (${extra.length} extra).`,
  };
}

const results = await Promise.all(
  (await listJavaScriptFiles(distributionDirectory)).map(minifyFile),
);
const tailwind = await compareTailwindSelectors(results);
const problems = [
  ...results.flatMap((result) => result.problems),
  ...tailwind.problems,
];
if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
const bytes = (key) =>
  results.reduce((total, result) => total + Buffer.byteLength(result[key]), 0);
console.log(
  `Minified ${results.length} dist files: ${bytes("before")} B -> ${bytes("after")} B. ${tailwind.summary}`,
);
