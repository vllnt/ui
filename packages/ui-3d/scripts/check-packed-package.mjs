import { createRequire } from "node:module";
import { mkdir, readdir, readFile, symlink } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import ts from "typescript";

import { assertFile, checkPackedPackage } from "../../../scripts/packed-package.mjs";

/** Subpaths that serve a built file: the subpath, then the file's name in `dist`. */
const builtSubpaths = [["./xr", "xr"]];

/** `@scope/name/sub/path` and `name/sub` both name the package that owns them. */
function packageName(specifier) {
  const [first, second] = specifier.split("/");
  return first.startsWith("@") ? `${first}/${second}` : first;
}

/**
 * Checks an unpacked package. The checks that follow `pnpm pack` live here so a
 * stand-in packer can run exactly the same ones.
 */
export async function verifyPacked(manifest, packedDirectory) {
  for (const field of ["dependencies", "optionalDependencies", "bundleDependencies", "bundledDependencies"]) {
    if (manifest[field] !== undefined) {
      throw new Error(`Packed ui-3d must have no runtime dependencies; found ${field}.`);
    }
  }

  for (const [subpath, name] of builtSubpaths) {
    for (const condition of ["types", "import", "default"]) {
      const target = manifest.exports?.[subpath]?.[condition];
      if (typeof target !== "string" || !target.startsWith("./dist/")) {
        throw new Error(`Packed exports["${subpath}"].${condition} must target dist; received ${target}.`);
      }
      await assertFile(join(packedDirectory, target), `exports["${subpath}"].${condition}`);
    }
    if (manifest.exports[subpath].import !== `./dist/${name}.js`) {
      throw new Error(`Packed exports["${subpath}"].import must be ./dist/${name}.js.`);
    }
  }
  if (manifest.exports?.["./package.json"] !== "./package.json") {
    throw new Error(`Packed exports["./package.json"] must be ./package.json.`);
  }

  // Every file may import its siblings and the declared peers, nothing else.
  const peers = Object.keys(manifest.peerDependencies ?? {});
  const distFiles = await readdir(join(packedDirectory, "dist"));
  const externals = new Map();
  for (const file of distFiles.filter((name) => /\.(js|d\.ts)$/.test(name))) {
    const source = await readFile(join(packedDirectory, "dist", file), "utf8");
    const info = ts.preProcessFile(source, true, true);
    const specifiers = [...info.importedFiles, ...info.typeReferenceDirectives, ...info.referencedFiles]
      .map((reference) => reference.fileName)
      .filter((specifier) => !specifier.startsWith("."));
    externals.set(file, specifiers);
    const stray = specifiers.filter((specifier) => !peers.includes(packageName(specifier)));
    if (stray.length > 0) {
      throw new Error(`Packed dist/${file} imports ${stray.join(", ")}, which is not a declared peer.`);
    }
  }

  // The components need the client boundary; the headset entry has no React and stays a plain module.
  const [indexCode, xrCode] = await Promise.all(
    ["index", "xr"].map((name) => readFile(join(packedDirectory, "dist", `${name}.js`), "utf8")),
  );
  if (!indexCode.startsWith('"use client";')) {
    throw new Error(`Packed dist/index.js must start with "use client".`);
  }
  if (/^\s*["']use client["']/.test(xrCode)) {
    throw new Error(`Packed dist/xr.js must not start with "use client"; it has no React in it.`);
  }

  // The headset provider reads ui-core's spatial entry and nothing from React or three.js.
  const xrImports = [...new Set(externals.get("xr.js"))];
  if (xrImports.join() !== "@vllnt/ui-core/spatial") {
    throw new Error(`Packed dist/xr.js must import only @vllnt/ui-core/spatial; found ${xrImports.join(", ")}.`);
  }

  // A consumer resolves each subpath through the exports map, from the tarball alone.
  const consumer = join(dirname(packedDirectory), "consumer");
  const linked = join(consumer, "node_modules/@vllnt/ui-3d");
  await mkdir(dirname(linked), { recursive: true });
  await symlink(packedDirectory, linked, "dir");
  const consumerRequire = createRequire(join(consumer, "entry.mjs"));
  for (const [subpath, target] of [
    ["@vllnt/ui-3d", "dist/index.js"],
    ["@vllnt/ui-3d/xr", "dist/xr.js"],
    ["@vllnt/ui-3d/package.json", "package.json"],
  ]) {
    const resolved = consumerRequire.resolve(subpath);
    if (resolved !== join(packedDirectory, target)) {
      throw new Error(`Packed ${subpath} resolves to ${resolved}, not ${target}.`);
    }
  }

  console.log(
    `Packed ui-3d resolves ., ./xr and ./package.json from dist, imports only its declared peers, keeps ./xr to ui-core spatial and has zero runtime dependencies (${manifest.version}).`,
  );
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await checkPackedPackage({
    conditions: ["import", "types"],
    fields: ["main", "module", "types"],
    name: "3d",
    packageDirectory: resolve(import.meta.dirname, ".."),
    verify: verifyPacked,
  });
}
