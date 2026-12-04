/**
 * Client-JS check for a root import of one client component (issue #882).
 *
 * Builds `scripts/client-js-fixture` with Next.js twice, once with webpack and
 * `optimizePackageImports: ["@vllnt/ui"]` and once with Turbopack (the Next 16
 * default), against the built package installed the way an app gets it
 * (`publishConfig` applied, `dist` copied into `node_modules/@vllnt/ui`). The
 * fixture has two routes that render the same client component: `/root`
 * imports it from `@vllnt/ui`, `/subpath` from `@vllnt/ui/switch`. It needs
 * Next 16 (`next build --webpack`), pinned in the package's devDependencies.
 *
 * A route's client JS is the gzipped size of every script its prerendered HTML
 * loads plus every chunk its RSC payload references. The check fails when the
 * root route loads more than `maxGapBytes` over the subpath route. Before the
 * fix the webpack root route loaded about 490 KB more (every `"use client"`
 * module of the package).
 *
 * Plain webpack with no `optimizePackageImports` is not checked: Next's
 * client-entry plugin makes every client module a barrel reaches a client
 * entry of the page, before `sideEffects` pruning, so no package layout
 * avoids it. The README tells webpack apps to add the option or use subpaths.
 *
 * Usage: pnpm -F @vllnt/ui check:client-js   (run `pnpm -F @vllnt/ui build` first;
 * `pnpm -F @vllnt/ui size` runs it after the bundle size budgets)
 * Set CLIENT_JS_KEEP=1 to keep the work directory (`.client-js/`).
 */

import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { gzipSync } from "node:zlib";

const label = "Client JS of a root import (scripts/check-client-js.mjs)";
const maxGapBytes = 5 * 1024;
const bundlers = ["webpack", "turbopack"];

const packageDirectory = resolve(import.meta.dirname, "..");
const repositoryRoot = resolve(packageDirectory, "../..");
const distribution = join(packageDirectory, "dist");
const workDirectory = join(packageDirectory, ".client-js");

/** Installs the built package into the work directory as an app gets it. */
function installPackage() {
  const manifest = JSON.parse(
    readFileSync(join(packageDirectory, "package.json"), "utf8"),
  );
  const { publishConfig, ...published } = manifest;
  const target = join(workDirectory, "node_modules/@vllnt/ui");
  mkdirSync(target, { recursive: true });
  writeFileSync(
    join(target, "package.json"),
    JSON.stringify({ ...published, ...publishConfig }, null, 2),
  );
  cpSync(distribution, join(target, "dist"), { recursive: true });
}

/** Gzipped bytes of the JS a prerendered route loads. */
function routeBytes(nextDirectory, route) {
  const html = readFileSync(
    join(nextDirectory, `server/app/${route}.html`),
    "utf8",
  );
  const rsc = readFileSync(
    join(nextDirectory, `server/app/${route}.rsc`),
    "utf8",
  );
  const chunks = new Set(
    [...`${html}\n${rsc}`.matchAll(/static\/chunks\/[^"'\s\\]+\.js/g)].map(
      ([path]) => path,
    ),
  );
  if (chunks.size === 0) throw new Error(`/${route} loads no JS chunks.`);
  let bytes = 0;
  for (const chunk of chunks) {
    bytes += gzipSync(readFileSync(join(nextDirectory, chunk))).length;
  }
  return bytes;
}

function kilobytes(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

/** Builds the fixture with each bundler; returns the failure messages. */
function measure(nextBin) {
  const failures = [];
  for (const bundler of bundlers) {
    const build = spawnSync(
      process.execPath,
      [nextBin, "build", `--${bundler}`],
      {
        cwd: workDirectory,
        encoding: "utf8",
        env: {
          ...process.env,
          CLIENT_JS_BUNDLER: bundler,
          CLIENT_JS_ROOT: repositoryRoot,
          NEXT_TELEMETRY_DISABLED: "1",
        },
      },
    );
    if (build.status !== 0) {
      console.error(build.stdout, build.stderr);
      failures.push(`next build --${bundler} failed.`);
      continue;
    }
    const nextDirectory = join(workDirectory, ".next");
    const root = routeBytes(nextDirectory, "root");
    const subpath = routeBytes(nextDirectory, "subpath");
    const gap = root - subpath;
    const ok = gap <= maxGapBytes;
    const line = `${bundler}: root import ${kilobytes(root)}, subpath import ${kilobytes(subpath)}, gap ${kilobytes(gap)} (max ${kilobytes(maxGapBytes)}, ×${(root / subpath).toFixed(2)})`;
    console.log(`${ok ? "✓" : "✗"} ${line}`);
    if (!ok) failures.push(line);
    rmSync(nextDirectory, { force: true, recursive: true });
  }
  return failures;
}

console.log(`== ${label}`);
if (!existsSync(join(distribution, "index.js"))) {
  console.error(
    `✗ ${label} failed: missing dist/index.js. Run \`pnpm -F @vllnt/ui build\` first.`,
  );
  process.exit(1);
}

let failures;
try {
  rmSync(workDirectory, { force: true, recursive: true });
  cpSync(join(import.meta.dirname, "client-js-fixture"), workDirectory, {
    recursive: true,
  });
  installPackage();
  failures = measure(
    createRequire(join(packageDirectory, "package.json")).resolve(
      "next/dist/bin/next",
    ),
  );
} finally {
  if (process.env.CLIENT_JS_KEEP !== "1") {
    rmSync(workDirectory, { force: true, recursive: true });
  }
}

if (failures.length > 0) {
  console.error(`\n✗ ${label} failed:`);
  for (const failure of failures) console.error(`  ${failure}`);
  console.error(
    "A root import of one client component must load about what its subpath import loads. Check that dist/index.js re-exports each component from its own module (scripts/subpaths.ts) and that no root module has a client directive.",
  );
  process.exit(1);
}
console.log(
  `All ${bundlers.length} builds load a root import within ${kilobytes(maxGapBytes)} of its subpath import.`,
);
