import { mkdir, readdir, readFile, symlink, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { basename, dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";

import ts from "typescript";

import { assertFile, checkPackedPackage } from "../../../scripts/packed-package.mjs";

const themeRuntimeExports = ["createNativeTheme", "darkTheme", "lightTheme"];
const rootOnlyExports = ["componentContracts", "designTokens", "tamaguiThemes", "tamaguiTokens"];
// Subpaths that map to a file of the package: the subpath, then the file it must serve.
const fileSubpaths = [
  ["./tokens.json", "tokens.json"],
  ["./tokens.schema.json", "tokens.schema.json"],
  ["./contracts.json", "component-contracts.json"],
  ["./contracts.schema.json", "component-contracts.schema.json"],
  ["./package.json", "package.json"],
];

// Resolve every subpath from a consumer using only the extracted tarball.
async function assertSubpathsResolve(packedDirectory) {
  const consumer = join(dirname(packedDirectory), "consumer");
  const linked = join(consumer, "node_modules/@vllnt/ui-core");
  await mkdir(dirname(linked), { recursive: true });
  await symlink(packedDirectory, linked, "dir");

  const runtimeEntry = join(consumer, "runtime.mjs");
  await writeFile(runtimeEntry, [
    'export * as theme from "@vllnt/ui-core/theme";',
    'export * as agent from "@vllnt/ui-core/agent";',
    'export * as spatial from "@vllnt/ui-core/spatial";',
    'export * as intentTarget from "@vllnt/ui-core/intent-target";',
    'export * as ring from "@vllnt/ui-core/ring";',
    'export * as scene from "@vllnt/ui-core/scene";',
    'export * as list from "@vllnt/ui-core/list";',
    "",
  ].join("\n"));
  const { theme, agent, spatial, intentTarget, ring, scene } = await import(pathToFileURL(runtimeEntry).href);
  // Node resolves these through the exports map, so a missing entry throws ERR_PACKAGE_PATH_NOT_EXPORTED.
  const consumerRequire = createRequire(runtimeEntry);
  const packedManifest = JSON.parse(await readFile(consumerRequire.resolve("@vllnt/ui-core/package.json"), "utf8"));
  if (packedManifest.name !== "@vllnt/ui-core") {
    throw new Error(`Packed ./package.json is not the ui-core manifest: ${packedManifest.name}.`);
  }
  for (const subpath of fileSubpaths.map(([name]) => name).filter((name) => name.endsWith(".schema.json"))) {
    consumerRequire.resolve(`@vllnt/ui-core/${subpath.slice(2)}`);
  }
  const missing = themeRuntimeExports.filter((name) => !(name in theme));
  if (missing.length > 0) {
    throw new Error(`Packed ./theme runtime is missing: ${missing.join(", ")}.`);
  }
  if (!isDeepStrictEqual(theme.createNativeTheme("dark").colors, theme.darkTheme.colors)) {
    throw new Error("Packed ./theme createNativeTheme does not return the dark theme colors.");
  }
  const snapshot = agent.createAgentUiSnapshot("pack");
  const state = { ready: true };
  const result = agent.reduceAgentUiEvent(snapshot, {
    version: 1, streamId: "pack", seq: 1, type: "state.snapshot", value: state,
  });
  if (!isDeepStrictEqual(result, { ok: true, snapshot: { ...snapshot, lastSeq: 1, state } })) {
    throw new Error("Packed ./agent did not fold the smoke event.");
  }
  if (!isDeepStrictEqual(spatial.matchVoiceIntent("Select Copy."), { intent: "activate", source: "voice", target: "copy" })) {
    throw new Error("Packed ./spatial did not match the smoke phrase.");
  }
  if (!isDeepStrictEqual(spatial.polarAngles({ count: 4 }), [0, 90, 180, 270])) {
    throw new Error("Packed ./spatial polarAngles returned the wrong angles.");
  }
  if (spatial.normalizeIntentTarget("Don’t save") !== "don't save") {
    throw new Error("Packed ./spatial normalizeIntentTarget returned the wrong form.");
  }
  if (spatial.polarAngles !== ring.polarAngles || spatial.normalizeIntentTarget !== intentTarget.normalizeIntentTarget) {
    throw new Error("Packed ./spatial does not re-export the ./ring and ./intent-target functions.");
  }
  if (!isDeepStrictEqual(ring.polarAngles({ count: 4 }), [0, 90, 180, 270])) {
    throw new Error("Packed ./ring polarAngles returned the wrong angles.");
  }
  if (intentTarget.normalizeIntentTarget("Don’t save") !== "don't save") {
    throw new Error("Packed ./intent-target normalizeIntentTarget returned the wrong form.");
  }
  if (scene.validateSceneSpec({ nodes: [], version: 1 }).length !== 0) {
    throw new Error("Packed ./scene rejected an empty scene.");
  }
  if (scene.validateSceneSpec({ nodes: [], version: 1, extra: true }).length !== 1) {
    throw new Error("Packed ./scene did not reject an unknown key.");
  }
  if (scene.depthOffset("z-4") !== 0.032) {
    throw new Error("Packed ./scene depthOffset returned the wrong offset.");
  }
  const { list } = await import(pathToFileURL(runtimeEntry).href);
  if (!isDeepStrictEqual(list.keyByOccurrence(["a", "a"], (text) => text).map(({ key }) => key), ["a-0", "a-1"])) {
    throw new Error("Packed ./list keyByOccurrence returned the wrong keys.");
  }
  if (list.rovingTarget({ current: 2, enabled: [true, true, true], key: "ArrowRight", loop: true }) !== 0) {
    throw new Error("Packed ./list rovingTarget did not wrap past the last item.");
  }

  const typesEntry = join(consumer, "types.ts");
  await writeFile(
    typesEntry,
    [
      'import { createNativeTheme, type NativeTheme, type ThemeColorScheme } from "@vllnt/ui-core/theme";',
      'import { createAgentUiSnapshot, reduceAgentUiEvent, type AgentUiEventV1, type AgentUiPart, type FoldResult } from "@vllnt/ui-core/agent";',
      'import { matchVoiceIntent, polarRadius, type InputIntent } from "@vllnt/ui-core/spatial";',
      'import { validateSceneSpec, type SceneSpec } from "@vllnt/ui-core/scene";',
      'import { normalizeIntentTarget } from "@vllnt/ui-core/intent-target";',
      'import { MAX_ITEMS_PER_RING, polarAngles } from "@vllnt/ui-core/ring";',
      'import { keyByOccurrence, rovingTarget, type OccurrenceKeyed } from "@vllnt/ui-core/list";',
      'export const keyed: readonly OccurrenceKeyed<string>[] = keyByOccurrence(["a", "a"], (text) => text);',
      "export const focused: number | undefined = rovingTarget({ current: 0, enabled: [true, true], key: \"ArrowRight\", loop: false });",
      'export const heard: InputIntent | undefined = matchVoiceIntent("next");',
      "export const radius: number = polarRadius({ count: 6, gap: 8, targetMin: 44 });",
      "export const angles: readonly number[] = polarAngles({ count: MAX_ITEMS_PER_RING });",
      'export const target: string = normalizeIntentTarget("Copy");',
      'const scene: SceneSpec = { nodes: [{ id: "menu", kind: "panel", label: "Menu", placement: { depth: "z-2", position: [0, 1.5, -2] } }], version: 1 };',
      "export const problems: readonly string[] = validateSceneSpec(scene);",
      'const scheme: ThemeColorScheme = "dark";',
      "const theme: NativeTheme = createNativeTheme(scheme);",
      "export const background: string = theme.colors.background;",
      'const event: AgentUiEventV1 = { version: 1, streamId: "pack", seq: 1, type: "state.patch", ops: [] };',
      'export const folded: FoldResult = reduceAgentUiEvent(createAgentUiSnapshot("pack"), event);',
      'const envelope = { version: 1, streamId: "pack" } as const;',
      'export const mappedEvents = [',
      '  { ...envelope, seq: 2, type: "resume", interruptId: "approval", decision: { action: "approve", reason: "Reviewed" } },',
      '  { ...envelope, seq: 3, type: "source.add", messageId: "m", partId: "link", url: "https://example.com/" },',
      '  { ...envelope, seq: 4, type: "source.add", messageId: "m", partId: "doc", title: "Notes", filename: "notes.txt" },',
      '  { ...envelope, seq: 5, type: "tool.error", callId: "call", stage: "input", error: { message: "Invalid" }, failedInput: { unexpected: true } },',
      '] satisfies readonly AgentUiEventV1[];',
      'export const source = { kind: "source", partId: "link", url: "https://example.com/" } satisfies AgentUiPart;',
      'export const failure = { status: "error", stage: "input", error: { message: "Invalid" }, failedInput: { unexpected: true } } satisfies Extract<AgentUiPart, { kind: "tool" }>["result"];',
      "",
    ].join("\n"),
  );
  const program = ts.createProgram([typesEntry], {
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
    exactOptionalPropertyTypes: true,
    noEmit: true,
    strict: true,
    types: [],
  });
  const diagnostics = ts.getPreEmitDiagnostics(program);
  if (diagnostics.length > 0) {
    throw new Error(
      `Packed subpath types do not resolve:\n${ts.formatDiagnostics(diagnostics, {
        getCanonicalFileName: (fileName) => fileName,
        getCurrentDirectory: () => consumer,
        getNewLine: () => "\n",
      })}`,
    );
  }
}

/**
 * Bundlers without tree-shaking (Metro) load every file an entry imports.
 * Check the complete runtime and declaration graphs for unwanted modules.
 */
async function assertGraphExcludes(entry, forbidden) {
  const pending = [entry];
  const seen = new Set();
  while (pending.length > 0) {
    const file = pending.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    const source = await readFile(file, "utf8");
    const found = forbidden.filter((name) => source.includes(name));
    if (found.length > 0) {
      throw new Error(
        `Packed ${basename(entry)} reaches ${found.join(", ")} in ${basename(file)}.`,
      );
    }
    for (const { fileName } of ts.preProcessFile(source, true, true).importedFiles) {
      if (file.endsWith(".d.ts")) {
        const { resolvedModule } = ts.resolveModuleName(fileName, file, {
          moduleResolution: ts.ModuleResolutionKind.Bundler,
        }, ts.sys);
        if (!resolvedModule) throw new Error(`Could not resolve ${fileName} from packed ${basename(file)}.`);
        pending.push(resolvedModule.resolvedFileName);
      } else {
        pending.push(join(dirname(file), fileName));
      }
    }
  }
}

await checkPackedPackage({
  conditions: ["import", "types"],
  fields: ["main", "module", "types"],
  name: "core",
  packageDirectory: resolve(import.meta.dirname, ".."),
  async verify(manifest, packedDirectory) {
    for (const field of ["dependencies", "peerDependencies", "optionalDependencies", "bundleDependencies", "bundledDependencies"]) {
      if (manifest[field] !== undefined) {
        throw new Error(`Packed core must have no runtime dependencies; found ${field}.`);
      }
    }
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
    for (const [subpath, file] of fileSubpaths) {
      if (manifest.exports?.[subpath] !== `./${file}`) {
        throw new Error(`Packed exports["${subpath}"] must be ./${file}; received ${manifest.exports?.[subpath]}.`);
      }
      await assertFile(join(packedDirectory, file), `exports["${subpath}"]`);
    }

    const themeExport = manifest.exports?.["./theme"];
    const agentExport = manifest.exports?.["./agent"];
    const spatialExport = manifest.exports?.["./spatial"];
    const intentTargetExport = manifest.exports?.["./intent-target"];
    const ringExport = manifest.exports?.["./ring"];
    const sceneExport = manifest.exports?.["./scene"];
    const listExport = manifest.exports?.["./list"];
    for (const [subpath, entry] of [["./theme", themeExport], ["./agent", agentExport], ["./spatial", spatialExport], ["./intent-target", intentTargetExport], ["./ring", ringExport], ["./scene", sceneExport], ["./list", listExport]]) {
      for (const condition of ["types", "react-native", "import", "default"]) {
        const target = entry?.[condition];
        if (typeof target !== "string" || !target.startsWith("./dist/")) {
          throw new Error(`Packed exports["${subpath}"].${condition} must target dist; received ${target}.`);
        }
        await assertFile(join(packedDirectory, target), `exports["${subpath}"].${condition}`);
      }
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

    await assertSubpathsResolve(packedDirectory);
    await assertGraphExcludes(join(packedDirectory, themeExport.import), rootOnlyExports);
    const agentExports = ["AgentUiEventV1", "createAgentUiSnapshot", "reduceAgentUiEvent"];
    const tokenExports = [...rootOnlyExports, ...themeRuntimeExports, "nativeTokens"];
    const spatialExports = ["createManualIntentProvider", "matchVoiceIntent", "normalizeIntentTarget", "polarRadius"];
    const sceneExports = ["depthOffset", "sortByDepth", "validateSceneSpec"];
    const spatialFamily = [...spatialExports, ...sceneExports];
    const listExports = ["keyByOccurrence", "rovingTarget"];
    const voiceExports = ["createManualIntentProvider", "matchVoiceIntent"];
    const intentTargetExports = ["normalizeIntentTarget"];
    const ringExports = ["MAX_ITEMS_PER_RING", "polarAngles", "polarRadius"];
    for (const condition of ["types", "react-native", "import", "default"]) {
      await assertGraphExcludes(join(packedDirectory, agentExport[condition]), [...tokenExports, ...spatialFamily, ...listExports]);
      await assertGraphExcludes(join(packedDirectory, themeExport[condition]), [...agentExports, ...spatialFamily, ...listExports]);
      await assertGraphExcludes(join(packedDirectory, spatialExport[condition]), [...tokenExports, ...agentExports, ...sceneExports, ...listExports]);
      await assertGraphExcludes(join(packedDirectory, listExport[condition]), [...tokenExports, ...agentExports, ...spatialFamily]);
      // The two small subpaths exist so a ring or a scope never loads the voice matcher, the provider or each other.
      await assertGraphExcludes(join(packedDirectory, ringExport[condition]), [...tokenExports, ...agentExports, ...sceneExports, ...voiceExports, ...intentTargetExports, ...listExports]);
      await assertGraphExcludes(join(packedDirectory, intentTargetExport[condition]), [...tokenExports, ...agentExports, ...sceneExports, ...voiceExports, ...ringExports, ...listExports]);
      // Every entry that names `InputIntentName` also exports it, so each declaration file imports it from the shared chunk. One that does not follows the first entry that does, and drags that entry's graph in.
      await assertGraphExcludes(join(packedDirectory, sceneExport[condition]), [...tokenExports, ...agentExports, ...spatialExports, ...listExports]);
    }
    for (const condition of ["types", "import"]) {
      await assertGraphExcludes(join(packedDirectory, manifest.exports["."][condition]), [...agentExports, ...spatialFamily, ...listExports]);
    }

    console.log(
      `Packed core resolves ./agent, ./spatial, ./intent-target, ./ring, ./scene, ./list and ./theme in Node ESM and TypeScript, with isolated graphs, relative-only dist imports and zero runtime dependencies (${manifest.version}).`,
    );
  },
});
