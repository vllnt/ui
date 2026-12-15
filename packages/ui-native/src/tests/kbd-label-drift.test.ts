import { readFileSync } from "node:fs";
import { join } from "node:path";

import ts from "typescript";

const WEB_KBD = join(__dirname, "../../../ui/src/components/atoms/kbd/kbd.tsx");
const NATIVE_KBD = join(__dirname, "../components/atoms/kbd/kbd.tsx");

type Literal = string | { readonly [key: string]: Literal };

function propertyName(name: ts.PropertyName): string {
  if (ts.isIdentifier(name) || ts.isStringLiteral(name)) return name.text;
  throw new Error(`Unsupported property name: ${name.getText()}`);
}

/** Reads a string or an object of strings from its source node. */
function literalOf(node: ts.Node): Literal {
  if (ts.isStringLiteralLike(node)) return node.text;
  if (ts.isAsExpression(node)) return literalOf(node.expression);
  if (ts.isObjectLiteralExpression(node)) {
    return Object.fromEntries(
      node.properties.map((property) => {
        if (!ts.isPropertyAssignment(property)) {
          throw new Error(`Unsupported member: ${property.getText()}`);
        }
        return [propertyName(property.name), literalOf(property.initializer)];
      }),
    );
  }
  throw new Error(`Unsupported value: ${node.getText()}`);
}

/** Reads the top-level `const name = {...}` table of a source file. */
function readTable(file: string, name: string): Literal {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  const declaration = source.statements
    .filter(ts.isVariableStatement)
    .flatMap((statement) => statement.declarationList.declarations)
    .find(
      (candidate) =>
        ts.isIdentifier(candidate.name) && candidate.name.text === name,
    );
  if (declaration?.initializer === undefined) {
    throw new Error(`No ${name} table in ${file}`);
  }
  return literalOf(declaration.initializer);
}

describe("Kbd label tables", () => {
  it.each(["MODIFIER_LABELS", "SPECIAL_KEY_LABELS"])(
    "keeps %s the same as web Kbd",
    (name) => {
      const web = readTable(WEB_KBD, name);

      expect(web).not.toEqual({});
      expect(readTable(NATIVE_KBD, name)).toEqual(web);
    },
  );
});
