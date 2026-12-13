import { mkdir, symlink } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";

import ts from "typescript";

import { isWebRenderer, packageNameOf } from "./module-edges.mjs";

/** Check the declarations as a consumer with only the matching peer installed. */
export async function checkRendererDeclarations(
  directory: string,
  files: Set<string>,
  roots: string[],
  peer: string | undefined,
  peerDirectory: string | undefined,
  store: string,
) {
  const modules = join(dirname(directory), "node_modules");
  const peerLink = peer && peerDirectory && join(modules, peer);
  if (peerLink && peerDirectory) {
    await mkdir(modules);
    await symlink(peerDirectory, peerLink, "dir");
  }
  const options: ts.CompilerOptions = {
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    target: ts.ScriptTarget.ESNext,
    lib: ["lib.esnext.d.ts", "lib.dom.d.ts", "lib.dom.iterable.d.ts"],
    noEmit: true,
    strict: true,
    skipLibCheck: false,
    types: [],
    typeRoots: [],
  };
  const host = ts.createCompilerHost(options);
  const libs = dirname(host.getDefaultLibFileName(options)) + sep;
  host.getCurrentDirectory = () => directory;

  function visible(file: string) {
    const path = resolve(directory, file);
    if (files.has(path) || (path.startsWith(libs) && /\/lib\.[\w.]+\.d\.ts$/.test(path))) {
      return true;
    }
    if (!peerLink) return false;
    // A peer's declarations can import dependencies through pnpm's hoist.
    // Check the resolved package so the hoist cannot expose another framework.
    const installedPackage = /^[^/.][^/]*\/node_modules\/(.+)$/;
    if (!path.startsWith(peerLink + sep) && !path.startsWith(store + sep)) {
      return false;
    }
    const real = ts.sys.realpath?.(path) ?? path;
    const installed = installedPackage.exec(relative(store, real));
    if (!installed) return false;
    const name = packageNameOf(installed[1]).replace(/^@types\//, "");
    return name === peer || (
      !name.startsWith("react") &&
      (!isWebRenderer(name) || (peer === "vue" && name.startsWith("@vue/")))
    );
  }

  host.fileExists = (file) => visible(file) && ts.sys.fileExists(file);
  host.readFile = (file) => visible(file) ? ts.sys.readFile(file) : undefined;
  const program = ts.createProgram(roots, options, host);
  const diagnostics = ts.getPreEmitDiagnostics(program);
  if (diagnostics.length) {
    throw new Error(`Packed renderer declarations failed:\n${ts.formatDiagnostics(diagnostics, host)}`);
  }
}
