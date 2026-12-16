import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import ts from "typescript";

import { publishedExportsPath, UI_PACKAGE } from "./registry-ui-exports";

const [, , directory, version] = process.argv;
if (!directory || !version || !/^\d+\.\d+\.\d+$/.test(version)) {
  throw new Error(
    "Usage: pnpm registry:snapshot-exports <extracted-package-dir> <version>",
  );
}

const manifest = JSON.parse(
  readFileSync(join(directory, "package.json"), "utf8"),
) as {
  name?: string;
  version?: string;
  exports?: { "."?: { types?: string } };
};
const types = manifest.exports?.["."]?.types;
if (manifest.name !== UI_PACKAGE || manifest.version !== version || !types) {
  throw new Error(
    `Expected the extracted ${UI_PACKAGE}@${version} tarball with root declarations.`,
  );
}

const entry = join(directory, types);
const program = ts.createProgram([entry], {
  module: ts.ModuleKind.NodeNext,
  noLib: true,
  types: [],
});
const checker = program.getTypeChecker();
const declaration = program.getSourceFile(entry);
const moduleSymbol = declaration && checker.getSymbolAtLocation(declaration);
const exports = moduleSymbol
  ? checker
      .getExportsOfModule(moduleSymbol)
      .map((symbol) => symbol.name)
      .sort()
  : [];
if (exports.length === 0) throw new Error(`No exports found in ${types}.`);
const output = publishedExportsPath(version);
mkdirSync(new URL(".", output), { recursive: true });
writeFileSync(output, `${exports.join("\n")}\n`);
console.log(
  `Recorded ${exports.length} exports from ${UI_PACKAGE}@${version}.`,
);
