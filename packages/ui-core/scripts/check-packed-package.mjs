import { mkdir, readdir, readFile, symlink, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";

import ts from "typescript";

import { assertFile, checkPackedPackage } from "../../../scripts/packed-package.mjs";

const themeRuntimeExports = ["createNativeTheme", "darkTheme", "lightTheme"];
const rootOnlyExports = ["componentContracts", "designTokens", "tamaguiThemes", "tamaguiTokens"];

/**
 * Imports `@vllnt/ui-core/theme` from a consumer folder next to the packed
 * package, so Node and TypeScript resolve it through the published export map.
 */
async function assertThemeSubpathResolves(packedDirectory) {
  const consumer = join(dirname(packedDirectory), "consumer");
  const linked = join(consumer, "node_modules/@vllnt/ui-core");
  await mkdir(dirname(linked), { recursive: true });
  await symlink(packedDirectory, linked, "dir");

  const runtimeEntry = join(consumer, "runtime.mjs");
  await writeFile(runtimeEntry, 'export * from "@vllnt/ui-core/theme";\n');
  const runtime = await import(pathToFileURL(runtimeEntry).href);
  const missing = themeRuntimeExports.filter((name) => !(name in runtime));
  if (missing.length > 0) {
    throw new Error(`Packed ./theme runtime is missing: ${missing.join(", ")}.`);
  }
  if (!isDeepStrictEqual(runtime.createNativeTheme("dark").colors, runtime.darkTheme.colors)) {
    throw new Error("Packed ./theme createNativeTheme does not return the dark theme colors.");
  }

  const typesEntry = join(consumer, "types.ts");
  await writeFile(
    typesEntry,
    [
      'import { createNativeTheme, type NativeTheme, type ThemeColorScheme } from "@vllnt/ui-core/theme";',
      'const scheme: ThemeColorScheme = "dark";',
      "const theme: NativeTheme = createNativeTheme(scheme);",
      "export const background: string = theme.colors.background;",
      "",
    ].join("\n"),
  );
  const program = ts.createProgram([typesEntry], {
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
    noEmit: true,
    strict: true,
    types: [],
  });
  const diagnostics = ts.getPreEmitDiagnostics(program);
  if (diagnostics.length > 0) {
    throw new Error(
      `Packed ./theme types do not resolve:\n${ts.formatDiagnostics(diagnostics, {
        getCanonicalFileName: (fileName) => fileName,
        getCurrentDirectory: () => consumer,
        getNewLine: () => "\n",
      })}`,
    );
  }
}

/**
 * Bundlers without tree-shaking (Metro) load every file `./theme` imports.
 * Fails when that file closure reaches the web tokens, contracts or Tamagui tables.
 */
async function assertThemeSubpathIsLean(themeEntry) {
  const pending = [themeEntry];
  const seen = new Set();
  while (pending.length > 0) {
    const file = pending.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    const source = await readFile(file, "utf8");
    const heavy = rootOnlyExports.filter((name) => source.includes(name));
    if (heavy.length > 0) {
      throw new Error(
        `Packed ./theme loads ${basename(file)}, which holds ${heavy.join(", ")}; keep the native tokens out of the root-only modules.`,
      );
    }
    for (const { fileName } of ts.preProcessFile(source, true, true).importedFiles) {
      pending.push(join(dirname(file), fileName));
    }
  }
}

await checkPackedPackage({
  conditions: ["import", "types"],
  fields: ["main", "module", "types"],
  name: "core",
  packageDirectory: resolve(import.meta.dirname, ".."),
  async verify(manifest, packedDirectory) {
    const tokensExport = manifest.exports?.["./tokens.json"];
    const contractsExport = manifest.exports?.["./contracts.json"];
    if (tokensExport !== "./tokens.json") {
      throw new Error(`Packed tokens export is invalid: ${tokensExport}.`);
    }
    if (contractsExport !== "./component-contracts.json") {
      throw new Error(`Packed contracts export is invalid: ${contractsExport}.`);
    }
    await assertFile(join(packedDirectory, tokensExport), "tokens export");
    await assertFile(join(packedDirectory, contractsExport), "contracts export");

    const themeExport = manifest.exports?.["./theme"];
    for (const condition of ["types", "react-native", "import", "default"]) {
      const target = themeExport?.[condition];
      if (typeof target !== "string" || !target.startsWith("./dist/")) {
        throw new Error(`Packed exports["./theme"].${condition} must target dist; received ${target}.`);
      }
      await assertFile(join(packedDirectory, target), `exports["./theme"].${condition}`);
    }

    // Every emitted file, shared chunks included, may only import its siblings.
    const distFiles = await readdir(join(packedDirectory, "dist"));
    for (const file of distFiles.filter((name) => /\.(js|d\.ts)$/.test(name))) {
      const source = await readFile(join(packedDirectory, "dist", file), "utf8");
      const info = ts.preProcessFile(source, true, true);
      const external = [
        ...info.importedFiles,
        ...info.typeReferenceDirectives,
        ...info.referencedFiles,
      ]
        .map((reference) => reference.fileName)
        .filter((specifier) => !specifier.startsWith("."));
      if (external.length > 0) {
        throw new Error(`Packed dist/${file} imports non-relative modules: ${external.join(", ")}.`);
      }
    }

    await assertThemeSubpathResolves(packedDirectory);
    await assertThemeSubpathIsLean(join(packedDirectory, themeExport.import));

    console.log(
      `Packed core package resolves runtime, types, tokens, contracts and the ./theme subpath (ESM and types) from published files, with relative-only dist imports (${manifest.version}).`,
    );
  },
});
