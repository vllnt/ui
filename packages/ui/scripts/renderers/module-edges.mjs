import { isAbsolute } from "node:path";

import ts from "typescript";

export const webRendererPackages = [
  "@vllnt/ui-wc",
  "@vllnt/ui-vue",
  "@vllnt/ui-svelte",
  "@vllnt/ui-solid",
  "vue",
  "svelte",
  "solid-js",
  "babel-preset-solid",
];

export function packageNameOf(specifier) {
  return specifier
    .split("/")
    .slice(0, specifier.startsWith("@") ? 2 : 1)
    .join("/");
}

export function isWebRenderer(specifier) {
  const name = specifier.split("/node_modules/").at(-1);
  return (
    webRendererPackages.includes(packageNameOf(name)) ||
    /^@(?:vue|sveltejs|solidjs)\//.test(name) ||
    /(?:^|\/)ui-(?:wc|vue|svelte|solid)(?:\/|$)/.test(specifier)
  );
}

/** Read module edges from code and declarations without matching example strings. */
export function moduleSpecifiers(file, contents) {
  const source = ts.createSourceFile(file, contents, ts.ScriptTarget.Latest);
  const specifiers = new Set([
    ...source.typeReferenceDirectives.map(({ fileName }) => fileName),
    ...source.referencedFiles.map(({ fileName }) =>
      isAbsolute(fileName) || fileName.startsWith(".")
        ? fileName
        : `./${fileName}`,
    ),
  ]);
  function visit(node) {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      specifiers.add(node.moduleSpecifier.text);
    } else if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) &&
          node.expression.text === "require"))
    ) {
      const [argument] = node.arguments;
      if (argument && ts.isStringLiteralLike(argument)) {
        specifiers.add(argument.text);
      } else {
        specifiers.add(
          `<computed ${argument?.getText(source) ?? "specifier"}>`,
        );
      }
    } else if (
      ts.isExternalModuleReference(node) &&
      node.expression &&
      ts.isStringLiteral(node.expression)
    ) {
      specifiers.add(node.expression.text);
    } else if (
      ts.isImportTypeNode(node) &&
      ts.isLiteralTypeNode(node.argument) &&
      ts.isStringLiteral(node.argument.literal)
    ) {
      specifiers.add(node.argument.literal.text);
    } else if (ts.isModuleDeclaration(node) && ts.isStringLiteral(node.name)) {
      specifiers.add(node.name.text);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return [...specifiers];
}

export function isComputedSpecifier(specifier) {
  return specifier.startsWith("<computed ");
}
