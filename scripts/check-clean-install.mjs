#!/usr/bin/env node
// Fails when a package that needs a 3D or SVG renderer is installed.
//
// The "Clean Install" job in ci.yml installs the web, native and token workspaces and leaves out
// `@vllnt/ui-3d` and the native catalog, the only workspaces that depend on these packages. Every
// other job installs the whole workspace, where they exist, so an import that reaches one of them
// by mistake still resolves there. Run this after that install: if one of them is present, a
// package in the install closure now depends on it, and building without it proves nothing.
//
// Node built-ins only. pnpm lays out every installed package as a folder of
// `node_modules/.pnpm`, named `<name>@<version>` with `/` written as `+`.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** Store folder prefixes of the packages a phone app or a plain web app never installs. */
const bannedStorePrefixes = ["three@", "@types+three@", "@react-three+", "react-native-svg@"];

/** Their names, as they appear directly under a `node_modules` folder. */
const bannedTopLevel = ["three", "@types/three", "@react-three", "react-native-svg"];

/**
 * The banned packages installed under `root`, as paths relative to it.
 * Throws when `root` has no install at all, so a misplaced step cannot pass by checking nothing.
 */
export function installedBannedPackages(root) {
  const store = join(root, "node_modules", ".pnpm");
  if (!existsSync(store)) {
    throw new Error(`${store} does not exist: run this after pnpm install`);
  }
  const found = readdirSync(store)
    .filter((entry) => bannedStorePrefixes.some((prefix) => entry.startsWith(prefix)))
    .map((entry) => join("node_modules", ".pnpm", entry));
  for (const name of bannedTopLevel) {
    if (existsSync(join(root, "node_modules", name))) found.push(join("node_modules", name));
  }
  return found.sort();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = process.argv[2] ?? process.cwd();
  let found;
  try {
    found = installedBannedPackages(root);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
  if (found.length > 0) {
    console.error("A 3D or SVG renderer package is installed in the clean install:");
    for (const path of found) console.error(`  - ${path}`);
    console.error(
      [
        "",
        "The clean install holds @vllnt/ui, @vllnt/ui-native and what they need. A package in that",
        "closure now depends on one of these. Keep the dependency in @vllnt/ui-3d or the native",
        "catalog, or make it an optional peer, so a plain web or phone app does not install it.",
      ].join("\n"),
    );
    process.exit(1);
  }
  console.log("Clean install check passed: no 3D or SVG renderer package is installed.");
}
