import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";

import ts from "typescript";

import { assertFile, checkPackedPackage } from "../../../scripts/packed-package.mjs";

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

    const entryFiles = [...new Set([manifest.module, manifest.types])];
    for (const entry of entryFiles) {
      const source = await readFile(join(packedDirectory, entry), "utf8");
      const info = ts.preProcessFile(source, true, true);
      const external = [
        ...info.importedFiles,
        ...info.typeReferenceDirectives,
        ...info.referencedFiles,
      ]
        .map((reference) => reference.fileName)
        .filter((specifier) => !specifier.startsWith("."));
      if (external.length > 0) {
        throw new Error(`Packed ${entry} imports non-relative modules: ${external.join(", ")}.`);
      }
    }

    console.log(
      `Packed core package resolves runtime, types, tokens, and contracts from published files, with relative-only entry imports (${manifest.version}).`,
    );
  },
});
