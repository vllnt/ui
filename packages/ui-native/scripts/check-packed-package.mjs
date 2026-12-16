import { mkdir, readFile, symlink, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";

import * as esbuild from "esbuild";
import ts from "typescript";

import { checkPackedPackage } from "../../../scripts/packed-package.mjs";

import {
  brokenOptionalRequires,
  GLASS_PEERS_FILE,
  OPTIONAL_PEERS,
} from "./optional-peers.mjs";
import { packageSubpaths } from "./write-subpaths.mjs";

const packageDirectory = resolve(import.meta.dirname, "..");

/** Every name a declaration file exports, kinds ignored. */
function declaredExports(source) {
  const file = ts.createSourceFile("index.d.ts", source, ts.ScriptTarget.Latest);
  return new Set(
    file.statements.flatMap((statement) => {
      if (ts.isExportDeclaration(statement)) {
        const clause = statement.exportClause;
        return clause && ts.isNamedExports(clause)
          ? clause.elements.map((element) => element.name.text)
          : [];
      }
      const exported = (ts.canHaveModifiers(statement) ? ts.getModifiers(statement) ?? [] : [])
        .some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword);
      if (!exported) return [];
      if (ts.isVariableStatement(statement)) {
        return statement.declarationList.declarations.map((declaration) => declaration.name.getText(file));
      }
      return statement.name ? [statement.name.text] : [];
    }),
  );
}

const sameNames = (actual, expected) =>
  JSON.stringify([...actual].sort()) === JSON.stringify([...expected].sort());

/**
 * Resolves every `@vllnt/ui-native/<name>` the barrel defines from a consumer
 * folder next to the packed package, the way Metro (`react-native`
 * condition) and TypeScript (`types`) do, and checks that each exports
 * exactly the barrel's names for it. `@vllnt/ui-native/package.json` has to
 * resolve too, to this package's manifest, so a tool can read the installed
 * version (Node refuses a file the `exports` map does not list).
 */
async function checkSubpaths(packedDirectory) {
  const subpaths = await packageSubpaths(packageDirectory);
  const consumer = join(dirname(packedDirectory), "consumer");
  const link = join(consumer, "node_modules/@vllnt/ui-native");
  await mkdir(dirname(link), { recursive: true });
  await symlink(packedDirectory, link, "dir");
  const consumerRequire = createRequire(join(consumer, "entry.js"));
  const packedManifest = JSON.parse(
    await readFile(consumerRequire.resolve("@vllnt/ui-native/package.json"), "utf8"),
  );
  if (packedManifest.name !== "@vllnt/ui-native") {
    throw new Error(`Packed ./package.json is not the ui-native manifest: ${packedManifest.name}.`);
  }
  const entryPoints = {};
  for (const { name } of subpaths) {
    const entry = join(consumer, `${name}.js`);
    // react-doctor-disable-next-line react-doctor/async-await-in-loop -- one tiny file per subpath, written before a single esbuild run
    await writeFile(entry, `export * from "@vllnt/ui-native/${name}";\n`);
    entryPoints[name] = entry;
  }

  const { errors, metafile } = await esbuild.build({
    absWorkingDir: consumer,
    bundle: true,
    conditions: ["react-native"],
    entryPoints,
    external: ["@vllnt/ui-core", "@vllnt/ui-core/*", "expo-blur", "expo-glass-effect", "react", "react/*", "react-native", "react-native/*"],
    format: "esm",
    logLevel: "silent",
    metafile: true,
    outdir: join(consumer, "out"),
    platform: "neutral",
    write: false,
  }).catch((error) => {
    throw new Error(`Packed subpaths do not resolve for Metro:\n${error.message}`);
  });
  if (errors.length > 0) throw new Error(`Packed subpaths failed to bundle: ${errors.length} errors.`);
  const runtimeExports = new Map(
    Object.entries(metafile.outputs)
      .filter(([path]) => path.endsWith(".js"))
      .map(([path, output]) => [relative("out", path).replace(/\.js$/, ""), output.exports]),
  );

  const rootDeclarations = declaredExports(
    await readFile(join(packedDirectory, "dist/index.d.ts"), "utf8"),
  );
  const options = {
    customConditions: ["react-native"],
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
  };
  for (const subpath of subpaths) {
    const values = subpath.modules.flatMap(({ names }) => names);
    const runtime = runtimeExports.get(subpath.name) ?? [];
    if (!sameNames(runtime, values)) {
      throw new Error(
        `Packed @vllnt/ui-native/${subpath.name} exports [${runtime.join(", ")}] at runtime, expected [${values.join(", ")}].`,
      );
    }
    const { resolvedModule } = ts.resolveModuleName(
      `@vllnt/ui-native/${subpath.name}`,
      join(consumer, "index.ts"),
      options,
      ts.sys,
    );
    const expectedTypes = join(packedDirectory, `dist/subpaths/${subpath.name}.d.ts`);
    if (!resolvedModule || ts.sys.realpath(resolvedModule.resolvedFileName) !== ts.sys.realpath(expectedTypes)) {
      throw new Error(
        `Packed @vllnt/ui-native/${subpath.name} types resolve to ${resolvedModule?.resolvedFileName}, expected dist/subpaths/${subpath.name}.d.ts.`,
      );
    }
    const declared = declaredExports(await readFile(expectedTypes, "utf8"));
    const names = [...values, ...subpath.types];
    if (!sameNames(declared, names)) {
      throw new Error(
        `Packed dist/subpaths/${subpath.name}.d.ts exports [${[...declared].join(", ")}], expected [${names.join(", ")}].`,
      );
    }
    const unknown = names.filter((name) => !rootDeclarations.has(name));
    if (unknown.length > 0) {
      throw new Error(
        `Packed dist/subpaths/${subpath.name}.d.ts re-exports names dist/index.d.ts lacks: ${unknown.join(", ")}.`,
      );
    }
  }
  return subpaths.length;
}

await checkPackedPackage({
  conditions: ["default", "import", "react-native", "types"],
  fields: ["main", "module", "react-native", "types"],
  name: "native",
  packageDirectory,
  async verify(manifest, packedDirectory) {
    const coreRange = manifest.dependencies?.["@vllnt/ui-core"];
    if (typeof coreRange !== "string" || coreRange.startsWith("workspace:")) {
      throw new Error(`Packed @vllnt/ui-core range is invalid: ${coreRange}.`);
    }

    if (manifest.exports?.["./package.json"] !== "./package.json") {
      throw new Error(`Packed exports["./package.json"] must be ./package.json; received ${manifest.exports?.["./package.json"]}.`);
    }

    for (const peer of OPTIONAL_PEERS) {
      if (manifest.peerDependenciesMeta?.[peer]?.optional !== true) {
        throw new Error(`Packed ${peer} must be an optional peer.`);
      }
      if (manifest.dependencies?.[peer] !== undefined) {
        throw new Error(`Packed ${peer} must not be a dependency.`);
      }
    }

    const glassPeers = await readFile(
      join(packedDirectory, GLASS_PEERS_FILE),
      "utf8",
    );
    const broken = brokenOptionalRequires(glassPeers);
    if (broken.length > 0) {
      throw new Error(
        `Packed ${GLASS_PEERS_FILE} must load ${broken.join(", ")} with a plain require so Metro treats it as optional.`,
      );
    }

    const subpathCount = await checkSubpaths(packedDirectory);

    console.log(
      `Packed native package resolves main, module, react-native, and types from dist, and ${subpathCount} @vllnt/ui-native/<name> subpaths for Metro and TypeScript with the barrel's names (${manifest.version}).`,
    );
  },
});
