import ts from "typescript";

type ImportedBindings = {
  names: Set<string>;
  symbols: Set<ts.Symbol>;
};

function walk(node: ts.Node, visit: (node: ts.Node) => void): void {
  visit(node);
  node.forEachChild((child) => {
    walk(child, visit);
  });
}

function memberName(node: ts.Node): string | undefined {
  if (ts.isPropertyAccessExpression(node)) return node.name.text;
  if (
    ts.isElementAccessExpression(node) &&
    ts.isStringLiteralLike(node.argumentExpression)
  ) {
    return node.argumentExpression.text;
  }
  return undefined;
}

function unparenthesizedParent(node: ts.Node): ts.Node {
  const parent = node.parent;
  return ts.isParenthesizedExpression(parent)
    ? unparenthesizedParent(parent)
    : parent;
}

/** Find the binding or member access that consumes a dynamic import. */
function importConsumer(call: ts.CallExpression): ts.Node | undefined {
  const parent = call.parent;
  if (
    ts.isPropertyAccessExpression(parent) &&
    parent.name.text === "then" &&
    ts.isCallExpression(parent.parent) &&
    parent.parent.expression === parent
  ) {
    const callback = parent.parent.arguments[0];
    if (
      callback &&
      (ts.isArrowFunction(callback) || ts.isFunctionExpression(callback))
    ) {
      return callback.parameters[0];
    }
  }
  if (ts.isAwaitExpression(parent)) {
    return unparenthesizedParent(parent);
  }
  return undefined;
}

function rememberBinding(
  binding: ts.BindingName,
  checker: ts.TypeChecker,
  { names, symbols }: ImportedBindings,
): void {
  if (ts.isIdentifier(binding)) {
    const symbol = checker.getSymbolAtLocation(binding);
    if (symbol) symbols.add(symbol);
    return;
  }
  if (!ts.isObjectBindingPattern(binding)) return;
  binding.elements.forEach((element) => {
    if (element.dotDotDotToken) return;
    const property = element.propertyName ?? element.name;
    if (ts.isIdentifier(property) || ts.isStringLiteralLike(property))
      names.add(property.text);
  });
}

function findImportConsumers(
  file: ts.SourceFile,
  packageName: string,
): ts.Node[] {
  const consumers: ts.Node[] = [];
  walk(file, (node) => {
    if (
      !ts.isCallExpression(node) ||
      node.expression.kind !== ts.SyntaxKind.ImportKeyword
    )
      return;
    const specifier = node.arguments[0];
    if (
      !specifier ||
      !ts.isStringLiteralLike(specifier) ||
      specifier.text !== packageName
    )
      return;
    const consumer = importConsumer(node);
    if (consumer) consumers.push(consumer);
  });
  return consumers;
}

function localChecker(file: ts.SourceFile): ts.TypeChecker {
  // Bind identifiers to distinguish shadowed variables.
  const options = { noLib: true, noResolve: true };
  const host = ts.createCompilerHost(options);
  host.getSourceFile = (name) => (name === file.fileName ? file : undefined);
  return ts.createProgram([file.fileName], options, host).getTypeChecker();
}

function collectMemberReads(
  file: ts.SourceFile,
  checker: ts.TypeChecker,
  { names, symbols }: ImportedBindings,
): void {
  walk(file, (node) => {
    if (
      (!ts.isPropertyAccessExpression(node) &&
        !ts.isElementAccessExpression(node)) ||
      !ts.isIdentifier(node.expression)
    )
      return;
    const symbol = checker.getSymbolAtLocation(node.expression);
    const name = memberName(node);
    if (name && symbol && symbols.has(symbol)) names.add(name);
  });
}

/** Resolve named member access on awaited imports and inline `.then` callbacks. */
export function dynamicImportedNames(
  file: ts.SourceFile,
  packageName: string,
): string[] {
  const consumers = findImportConsumers(file, packageName);
  if (consumers.length === 0) return [];

  const checker = localChecker(file);
  const bindings: ImportedBindings = { names: new Set(), symbols: new Set() };
  consumers.forEach((consumer) => {
    if (ts.isVariableDeclaration(consumer) || ts.isParameter(consumer)) {
      rememberBinding(consumer.name, checker, bindings);
    } else {
      const name = memberName(consumer);
      if (name) bindings.names.add(name);
    }
  });
  collectMemberReads(file, checker, bindings);
  return [...bindings.names];
}
