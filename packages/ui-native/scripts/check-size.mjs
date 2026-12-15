/**
 * Bundle-size budgets for the built `@vllnt/ui-native` and `@vllnt/ui-core`.
 *
 * Two measures, because the bundlers that consume this package differ:
 *
 * 1. `esbuild` checks: what a tree-shaking bundler ships (esbuild, webpack,
 *    Expo with tree shaking on). Minified ESM, `__DEV__` false, react,
 *    react-native and the optional peers external. Budgets in minified and
 *    gzip bytes.
 * 2. `importWalk` checks: what Metro ships. Metro, Expo's default bundler,
 *    does not tree-shake: it keeps every module a published entry reaches
 *    through static imports, so one component import costs the whole graph.
 *    Each entry gets a budget in raw `dist` bytes, and every entry has a cap
 *    on how many `@vllnt/ui-core` bytes it reaches. A pattern export (`./*`,
 *    one subpath per component) is walked once per file it matches, under the
 *    pattern's budget unless the entry has its own (`./button`). The
 *    `coreEntries` list gives a `@vllnt/ui-core` subpath its own budget in the
 *    same raw `dist` bytes, so a subpath that must stay small cannot grow
 *    unseen.
 *
 * Both measures read the published shape: `publishConfig.exports` of both
 * packages, resolved to their `dist` files.
 *
 * Usage: pnpm -F @vllnt/ui-native size
 *   (run `pnpm --filter '@vllnt/ui-native...' build` first)
 * To change a budget, edit `scripts/size-budget.json` and give the reason in
 * the PR.
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";

import * as esbuild from "esbuild";

/** Imports that resolve in the consumer's app, never to our `dist`. */
const PEERS = [
  "expo-blur",
  "expo-glass-effect",
  "react",
  "react/*",
  "react-native",
  "react-native/*",
];

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

/**
 * `publishConfig.exports` key → absolute file Metro would load. A pattern
 * key such as `"./*"` → `"./dist/subpaths/*.js"` gives one entry per built
 * file it matches (`"./button"`), and `patterns` maps each of those back to
 * the pattern key.
 */
function publishedEntries(packageDirectory) {
  const { publishConfig } = readJson(join(packageDirectory, "package.json"));
  const entries = new Map();
  const patterns = new Map();
  for (const [key, target] of Object.entries(publishConfig.exports)) {
    const file =
      typeof target === "string"
        ? target
        : (target["react-native"] ?? target.import ?? target.default);
    if (!file.endsWith(".js")) continue;
    if (!key.includes("*")) {
      entries.set(key, join(packageDirectory, file));
      continue;
    }
    const match = file.match(/^(.*)\/\*\.js$/);
    const directory = match && join(packageDirectory, match[1]);
    if (!directory || !existsSync(directory)) {
      throw new Error(
        `publishConfig.exports["${key}"] must target <built directory>/*.js; ${file} matches nothing. Run the build first.`,
      );
    }
    for (const name of readdirSync(directory).filter((path) => path.endsWith(".js"))) {
      const expanded = key.replaceAll("*", name.slice(0, -3));
      if (entries.has(expanded)) continue;
      entries.set(expanded, join(directory, name));
      patterns.set(expanded, key);
    }
  }
  return Object.assign(entries, { patterns });
}

/** Resolves `@vllnt/ui-core[/sub]` and `@vllnt/ui-native[/sub]` to `dist`. */
function publishedShape(packages) {
  return {
    name: "published-shape",
    setup(build) {
      build.onResolve(
        { filter: /^@vllnt\/ui-(core|native)(\/.*)?$/ },
        ({ path }) => {
          const [, name, subpath] = path.match(/^@vllnt\/ui-(core|native)(\/.*)?$/);
          const file = packages[name].get(subpath ? `.${subpath}` : ".");
          return file
            ? { path: file }
            : { errors: [{ text: `@vllnt/ui-${name} does not export ${path}` }] };
        },
      );
    },
  };
}

/**
 * Metro's view of one entry: no tree shaking and no `sideEffects` pruning, so
 * the bundle holds every file a static import reaches, at its full size.
 */
async function walkEntry(file, shared, { coreDirectory, nativeDirectory }) {
  const { metafile } = await esbuild.build({
    ...shared,
    entryPoints: [file],
    ignoreAnnotations: true,
    treeShaking: false,
  });
  const inputs = Object.entries(metafile.inputs).map(([path, { bytes }]) => ({
    bytes,
    path: resolve(nativeDirectory, path),
  }));
  const inCore = inputs.filter(({ path }) =>
    path.startsWith(coreDirectory + sep),
  );
  return {
    bytes: inputs.reduce((sum, input) => sum + input.bytes, 0),
    coreBytes: inCore.reduce((sum, input) => sum + input.bytes, 0),
    files: inputs.length,
    inCore,
  };
}

function entrySource(exports) {
  return exports === "*"
    ? `export * from "@vllnt/ui-native";`
    : `export { ${exports.join(", ")} } from "@vllnt/ui-native";`;
}

/**
 * Measures both packages against `budget` and lists every failure with the
 * fix. Pure apart from reading the two package directories.
 */
export async function checkSize({ budget, coreDirectory, nativeDirectory }) {
  const failures = [];
  const packages = {
    core: publishedEntries(coreDirectory),
    native: publishedEntries(nativeDirectory),
  };
  const shared = {
    absWorkingDir: nativeDirectory,
    bundle: true,
    external: PEERS,
    format: "esm",
    logLevel: "silent",
    metafile: true,
    platform: "neutral",
    plugins: [publishedShape(packages)],
    target: "es2020",
    write: false,
  };

  const distribution = join(nativeDirectory, "dist");
  const chunks = readdirSync(distribution, { recursive: true }).filter(
    (file) => /(^|[/\\])chunk-[^/\\]*\.js$/.test(file),
  );
  for (const chunk of chunks) {
    failures.push(
      `dist/${chunk} is a shared chunk: keep \`splitting: false\` in tsup.config.ts. With a chunk, every module imports it and Metro keeps each import.`,
    );
  }

  const esbuildRows = [];
  for (const check of budget.esbuild) {
    // react-doctor-disable-next-line react-doctor/async-await-in-loop -- the checks are few and each build is fast; running them one at a time keeps memory flat on shared CI hosts
    const result = await esbuild.build({
      ...shared,
      define: { __DEV__: "false", "process.env.NODE_ENV": '"production"' },
      legalComments: "none",
      minify: true,
      stdin: {
        contents: entrySource(check.exports),
        loader: "js",
        resolveDir: nativeDirectory,
      },
    });
    const code = result.outputFiles[0].contents;
    const row = {
      bytes: code.length,
      gzipBytes: gzipSync(code, { level: 9 }).length,
      ...check,
    };
    esbuildRows.push(row);
    if (row.bytes > check.maxBytes || row.gzipBytes > check.maxGzipBytes) {
      const inputs = Object.entries(
        Object.values(result.metafile.outputs)[0].inputs,
      )
        .sort(([, a], [, b]) => b.bytesInOutput - a.bytesInOutput)
        .slice(0, 5)
        .map(([path, { bytesInOutput }]) => `${path} ${bytesInOutput} B`);
      failures.push(
        `${check.name}: ${row.bytes} B minified / ${row.gzipBytes} B gzip exceeds the ${check.maxBytes} / ${check.maxGzipBytes} B budget. Largest modules: ${inputs.join(", ")}. Shrink the module that grew, or keep a heavy dependency out of the theme and primitives every component loads.`,
      );
    }
  }

  const walkRows = [];
  const { coreEntries = [], entries, uiCoreMaxBytes } = budget.importWalk;
  const directories = { coreDirectory, nativeDirectory };
  const budgets = new Map(entries.map(({ entry, maxBytes }) => [entry, maxBytes]));
  const { patterns } = packages.native;
  for (const { entry } of entries) {
    const known = entry.includes("*")
      ? [...patterns.values()].includes(entry)
      : packages.native.has(entry);
    if (!known) {
      failures.push(
        `importWalk entry "${entry}" is not in publishConfig.exports: remove it from scripts/size-budget.json.`,
      );
    }
  }
  // An exact budget (`"./button"`) wins over its pattern's (`"./*"`).
  const walks = [];
  for (const [key, file] of packages.native) {
    const pattern = patterns.get(key);
    const maxBytes = budgets.get(key) ?? (pattern && budgets.get(pattern));
    if (maxBytes === undefined) {
      const missing = `publishConfig.exports["${pattern ?? key}"]`;
      if (failures.some((failure) => failure.startsWith(missing))) continue;
      failures.push(
        `publishConfig.exports["${pattern ?? key}"] has no import-walk budget: add { "entry": "${pattern ?? key}", "maxBytes": <measured + 3%> } to importWalk.entries in scripts/size-budget.json.`,
      );
      continue;
    }
    walks.push({ entry: key, file, maxBytes, pattern: budgets.has(key) ? undefined : pattern });
  }
  for (const { entry, file, maxBytes, pattern } of walks) {
    // react-doctor-disable-next-line react-doctor/async-await-in-loop -- one build per published entry; a handful at most
    const { inCore, ...measured } = await walkEntry(file, shared, directories);
    const row = { ...measured, entry, maxBytes, pattern };
    walkRows.push(row);
    if (row.bytes > maxBytes) {
      failures.push(
        `"${entry}" reaches ${row.files} files, ${row.bytes} B through static imports, over its ${maxBytes} B budget. Metro bundles all of it for one import. Remove the new static import (import the one module you need instead of a barrel, or load it lazily).`,
      );
    }
    if (row.coreBytes > uiCoreMaxBytes) {
      const coreFiles = inCore
        .map(({ path }) => relative(coreDirectory, path))
        .join(", ");
      failures.push(
        `"${entry}" reaches ${row.coreBytes} B of @vllnt/ui-core (${coreFiles}), over the ${uiCoreMaxBytes} B cap. Import only the theme values a renderer needs, from the narrowest @vllnt/ui-core subpath, and never re-export the ui-core root from ui-native.`,
      );
    }
  }

  const coreRows = [];
  for (const { entry, maxBytes } of coreEntries) {
    const file = packages.core.get(entry);
    if (file === undefined) {
      failures.push(
        `importWalk.coreEntries "${entry}" is not in the @vllnt/ui-core publishConfig.exports: remove it from scripts/size-budget.json.`,
      );
      continue;
    }
    // react-doctor-disable-next-line react-doctor/async-await-in-loop -- one build per budgeted ui-core entry; two at most
    const { bytes, files } = await walkEntry(file, shared, directories);
    coreRows.push({ bytes, entry, files, maxBytes });
    if (bytes > maxBytes) {
      failures.push(
        `@vllnt/ui-core "${entry}" reaches ${files} files, ${bytes} B through static imports, over its ${maxBytes} B budget. Metro bundles all of it for one import. Remove the new static import, or move what grew into its own subpath.`,
      );
    }
  }

  return { coreRows, esbuildRows, failures, walkRows };
}

function printTable(rows) {
  const widths = rows[0].map((_, column) =>
    Math.max(...rows.map((cells) => String(cells[column]).length)),
  );
  for (const cells of rows) {
    console.log(
      cells
        .map((cell, column) =>
          column === 0
            ? String(cell).padEnd(widths[column])
            : String(cell).padStart(widths[column]),
        )
        .join("  "),
    );
  }
}

async function main() {
  const nativeDirectory = resolve(import.meta.dirname, "..");
  const coreDirectory = resolve(nativeDirectory, "../ui-core");
  for (const directory of [nativeDirectory, coreDirectory]) {
    if (!existsSync(join(directory, "dist/index.js"))) {
      console.error(
        `Missing ${relative(process.cwd(), join(directory, "dist/index.js"))}. Run \`pnpm --filter '@vllnt/ui-native...' build\` first.`,
      );
      process.exit(1);
    }
  }
  const budget = readJson(join(import.meta.dirname, "size-budget.json"));
  const { coreRows, esbuildRows, failures, walkRows } = await checkSize({
    budget,
    coreDirectory,
    nativeDirectory,
  });

  console.log("== esbuild (tree-shaking bundlers), bytes");
  printTable([
    ["check", "minified", "budget", "gzip", "budget"],
    ...esbuildRows.map((row) => [
      row.name,
      row.bytes,
      row.maxBytes,
      row.gzipBytes,
      row.maxGzipBytes,
    ]),
  ]);
  // Entries under a pattern budget: only the five largest, to keep the log short.
  const shown = [
    ...walkRows.filter((row) => !row.pattern),
    ...walkRows
      .filter((row) => row.pattern)
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 5),
  ];
  const patternRows = walkRows.filter((row) => row.pattern);
  console.log("\n== Metro import walk (no tree shaking), raw dist bytes");
  printTable([
    ["entry", "files", "bytes", "budget", "ui-core", "cap"],
    ...shown.map((row) => [
      row.pattern ? `${row.entry} (${row.pattern})` : row.entry,
      row.files,
      row.bytes,
      row.maxBytes,
      row.coreBytes,
      budget.importWalk.uiCoreMaxBytes,
    ]),
  ]);
  if (patternRows.length > 0) {
    console.log(
      `${patternRows.length} entries under a pattern budget; the five largest are shown. Largest ui-core share: ${Math.max(...walkRows.map((row) => row.coreBytes))} B.`,
    );
  }

  if (coreRows.length > 0) {
    console.log("\n== @vllnt/ui-core entries, Metro import walk, raw dist bytes");
    printTable([
      ["entry", "files", "bytes", "budget"],
      ...coreRows.map((row) => [row.entry, row.files, row.bytes, row.maxBytes]),
    ]);
  }

  if (failures.length > 0) {
    console.error("\n✗ Native bundle-size budgets failed (scripts/check-size.mjs):");
    for (const failure of failures) console.error(`- ${failure}`);
    console.error(
      "If the growth is intended, raise the budget in packages/ui-native/scripts/size-budget.json and give the reason in the PR.",
    );
    process.exit(1);
  }
  console.log(
    `\nAll ${esbuildRows.length} esbuild checks and ${walkRows.length} import walks are within budget.`,
  );
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
