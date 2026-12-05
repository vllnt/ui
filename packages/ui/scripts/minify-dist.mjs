/**
 * Last build step: minifies every `.js` file in `dist`, then checks the result.
 *
 * Only whitespace and syntax are minified (esbuild `minifySyntax`, then a swc
 * whitespace pass with no compression and no renaming), so names stay readable
 * for people and agents who read the package in `node_modules`. Consumers'
 * bundlers minify anyway; this only shrinks the install.
 *
 * It runs after `scripts/write-subpaths.ts`, which looks for tsup's
 * unminified `export * from "./components/index.js";` line in `dist/index.js`.
 *
 * Why swc for the whitespace pass: esbuild's `minifyWhitespace` deletes every
 * `/* @__PURE__ *\/` annotation when it is not bundling, and terser keeps them
 * but moves some off their call (`/* @__PURE__ *\/ return jsx(...)`). Bundlers
 * use those annotations to drop unused code, so losing them makes consumer
 * bundles bigger.
 *
 * The build fails when a file:
 * - has fewer `@__PURE__` annotations directly before a call or `new` than its
 *   source file, or than before this step;
 * - started with a `"use client"` directive and no longer does.
 *
 * Usage: part of `pnpm -F @vllnt/ui build`.
 */

import { existsSync } from "node:fs";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";

import { minify } from "@swc/core";
import { transform } from "esbuild";

const packageDirectory = resolve(import.meta.dirname, "..");
const distributionDirectory = join(packageDirectory, "dist");
const sourceDirectory = join(packageDirectory, "src");

const annotationPattern = /\/\*\s*[#@]__PURE__\s*\*\//g;
/** An annotation that still marks a call: `/* @__PURE__ *\/ a.b(`, `(`, or `new`. */
const attachedAnnotationPattern =
  /\/\*\s*[#@]__PURE__\s*\*\/\s*(?:new\b|\(|[A-Za-z_$][\w$]*(?:\s*\.\s*[A-Za-z_$][\w$]*)*\s*\()/g;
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
  const syntax = await transform(code, {
    format: "esm",
    loader: "js",
    minifySyntax: true,
    target: "es2020",
  });
  const minified = await minify(syntax.code, {
    compress: false,
    format: { comments: "some", preserveAnnotations: true },
    mangle: false,
    module: true,
  });
  await writeFile(file, minified.code);

  const name = relative(packageDirectory, file);
  const required = Math.max(
    await sourceAnnotations(file),
    count(attachedAnnotationPattern, code),
  );
  const kept = count(attachedAnnotationPattern, minified.code);
  const problems = [];
  if (kept < required) {
    problems.push(
      `${name} keeps ${kept} of ${required} /* @__PURE__ */ annotations on a call. Bundlers need them to drop unused code: keep swc's preserveAnnotations and do not use esbuild's minifyWhitespace in scripts/minify-dist.mjs or tsup.config.ts.`,
    );
  }
  if (useClientPattern.test(code) && !useClientPattern.test(minified.code)) {
    problems.push(
      `${name} lost its leading "use client" directive. Next.js ignores a directive that is not first: keep the minifier from adding anything before it.`,
    );
  }
  return {
    after: Buffer.byteLength(minified.code),
    before: Buffer.byteLength(code),
    problems,
  };
}

const results = await Promise.all(
  (await listJavaScriptFiles(distributionDirectory)).map(minifyFile),
);
const problems = results.flatMap((result) => result.problems);
if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
const before = results.reduce((total, result) => total + result.before, 0);
const after = results.reduce((total, result) => total + result.after, 0);
console.log(
  `Minified ${results.length} dist files: ${before} B -> ${after} B.`,
);
