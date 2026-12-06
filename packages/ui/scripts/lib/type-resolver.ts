/**
 * Resolves the types a props table shows, from the component source and without a compiler.
 *
 * - An alias of string or number literals is inlined: with `type Tone = "a" | "b"`, `tone?: Tone`
 *   reads `"a" | "b"`.
 * - An indexed access takes the member of an object type (`Props["labels"]`) or the values of a
 *   cva variant (`VariantProps<typeof v>["tone"]`).
 * - `keyof typeof table` lists the keys of a const object, `(typeof LIST)[number]` the items of a
 *   const array, and `NonNullable<...>` drops `null` and `undefined`.
 *
 * What cannot be resolved stays named. `declared` says which of those names this repo declares
 * and in which file, so the docs can link them. Names this repo does not declare (DOM, React,
 * vendor types) are left alone.
 */

import { dirname, join } from "path";

import { bracketStep, declarationEnd, parseMembers, readObjectType } from "./component-source.ts";

/** Returns the text of a source file, or undefined when there is no such file. */
export type ReadSource = (path: string) => string | undefined;

export interface TypeResolution {
  /** The type as the table shows it. */
  text: string;
  /** Types this repo declares that stay named in `text`, each with the file that declares it. */
  declared: Record<string, string>;
}

export interface TypePart {
  text: string;
  /** Set when the part is the name of a declared type. */
  reference?: string;
}

interface Declaration {
  body: string;
  file: string;
  generic: boolean;
}

/** A longer union stays named, and is linked, so a table cell stays readable. */
const MAX_UNION_LENGTH = 160;
/** An indexed access that resolves to something longer than this stays as written. */
const MAX_MEMBER_LENGTH = 200;
const MAX_DEPTH = 6;

const STRING_LITERAL = /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`/g;
const LITERAL_MEMBER = /^(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|-?\d+(?:\.\d+)?|true|false|null|undefined)$/;
/** A type name: `Foo`, not `React.Foo`, not `typeof Foo`, not the key in `{ Foo: string }`. */
const TYPE_NAME = /(?<![.\w])(?<!\btypeof\s+)([A-Z]\w*)\b(?!\s*\??:)/g;
const VARIANT_PROPS = /^VariantProps<\s*typeof\s+(\w+)\s*>$/;

function endOfString(text: string, start: number): number {
  const quote = text[start];
  for (let i = start + 1; i < text.length; i++) {
    if (text[i] === "\\") i++;
    else if (text[i] === quote) return i;
  }
  return text.length - 1;
}

/** Calls `onCode` for every part of `text` outside string literals, with the part's offset. */
function scanCode(text: string, onCode: (code: string, offset: number) => void): void {
  let last = 0;
  for (const match of text.matchAll(STRING_LITERAL)) {
    const index = match.index ?? 0;
    onCode(text.slice(last, index), last);
    last = index + match[0].length;
  }
  onCode(text.slice(last), last);
}

/** Applies `change` to the parts of `text` outside string literals. */
function outsideStrings(text: string, change: (code: string) => string): string {
  const parts: string[] = [];
  let last = 0;
  for (const match of text.matchAll(STRING_LITERAL)) {
    const index = match.index ?? 0;
    parts.push(change(text.slice(last, index)), match[0]);
    last = index + match[0].length;
  }
  parts.push(change(text.slice(last)));
  return parts.join("");
}

/** The text between the bracket at `open` and its match, skipping strings and comments. */
function enclosed(text: string, open: number): string {
  const opener = text[open];
  const closer = opener === "{" ? "}" : opener === "[" ? "]" : ")";
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    const char = text[i];
    if (char === '"' || char === "'" || char === "`") i = endOfString(text, i);
    else if (char === "/" && text[i + 1] === "/") i = text.indexOf("\n", i) === -1 ? text.length : text.indexOf("\n", i);
    else if (char === "/" && text[i + 1] === "*") i = text.indexOf("*/", i + 2) === -1 ? text.length : text.indexOf("*/", i + 2) + 1;
    else if (char === opener) depth++;
    else if (char === closer && --depth === 0) return text.slice(open + 1, i);
  }
  return text.slice(open + 1);
}

/** Splits at `separator` outside brackets and strings; drops comments and empty parts. */
function splitTopLevel(text: string, separator: "," | "|"): string[] {
  const parts: string[] = [];
  let current = "";
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const char = text[i] ?? "";
    if (char === '"' || char === "'" || char === "`") {
      const end = endOfString(text, i);
      current += text.slice(i, end + 1);
      i = end;
    } else if (char === "/" && text[i + 1] === "/") {
      const end = text.indexOf("\n", i);
      i = end === -1 ? text.length : end;
    } else if (char === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2);
      i = end === -1 ? text.length : end + 1;
    } else if (char === separator && depth <= 0) {
      parts.push(current);
      current = "";
    } else {
      current += char;
      if (char === "{") depth++;
      else if (char === "}") depth--;
      else depth += bracketStep(text, i);
    }
  }
  parts.push(current);
  return parts.map((part) => part.trim()).filter((part) => part !== "");
}

/** The members of a union, split outside brackets and strings: `Record<"a" | "b", X>` is one member. */
export function splitUnion(type: string): string[] {
  return splitTopLevel(type, "|");
}

/** `key: value` entries at the top level of the first object literal in `objectText`. */
function objectEntries(objectText: string): Array<{ key: string; value: string }> {
  const open = objectText.indexOf("{");
  if (open === -1) return [];
  const entries: Array<{ key: string; value: string }> = [];
  for (const entry of splitTopLevel(enclosed(objectText, open), ",")) {
    const match = /^(?:"([^"]+)"|'([^']+)'|([\w$]+))\s*:\s*([\s\S]*)$/.exec(entry);
    const key = match?.[1] ?? match?.[2] ?? match?.[3];
    if (key !== undefined) entries.push({ key, value: match?.[4] ?? "" });
  }
  return entries;
}

/**
 * `text` without the block comments it starts with (`/* @__PURE__ *\/ cva(…)` → `cva(…)`), or
 * undefined when one of them never closes. A loop, not a regex: a repeated group with a lazy
 * `[\s\S]*?` inside backtracks exponentially on input like `/*` then many `*\/\/*`.
 */
function afterLeadingComments(text: string): string | undefined {
  let rest = text.trimStart();
  while (rest.startsWith("/*")) {
    const end = rest.indexOf("*/", 2);
    if (end === -1) return undefined;
    rest = rest.slice(end + 2).trimStart();
  }
  return rest;
}

/** A key or item as a type: `true`, `2`, `"sm"`. */
function literal(value: string): string {
  return /^(?:true|false|-?\d+(?:\.\d+)?)$/.test(value) ? value : `"${value}"`;
}

/** The union written with single spaces, or undefined when it is not made of literals only. */
function literalUnion(text: string): string | undefined {
  const members = splitTopLevel(text, "|");
  const union = members.join(" | ");
  return members.length > 0 && members.every((member) => LITERAL_MEMBER.test(member)) ? union : undefined;
}

/** Adds the parentheses a union needs next to `[]` or `&`, and a function type next to `|`, `&` or `[]`. */
function parenthesize(type: string, before: string, after: string): string {
  const union = splitTopLevel(type, "|").length > 1;
  const callback = type.includes("=>");
  const arrayNext = /^\s*\[/.test(after);
  const intersection = /&\s*$/.test(before) || /^\s*&/.test(after);
  const unionNeighbour = /\|\s*$/.test(before) || /^\s*\|/.test(after);
  return (union && (arrayNext || intersection)) || (callback && (arrayNext || intersection || unionNeighbour))
    ? `(${type})`
    : type;
}

/**
 * Builds a resolver for the types written in `file`. Declarations are looked up in the file, in
 * the files it imports with a relative path, and in `siblings` (the other sources of the same
 * component folder).
 */
export function createTypeResolver(
  file: string,
  readSource: ReadSource,
  siblings: readonly string[] = [],
): (type: string) => TypeResolution {
  const loaded = new Map<string, { declarations: Map<string, Declaration>; source: string } | undefined>();

  function load(path: string): { declarations: Map<string, Declaration>; source: string } | undefined {
    if (!loaded.has(path)) {
      const source = readSource(path);
      loaded.set(path, source === undefined ? undefined : { declarations: readDeclarations(source, path), source });
    }
    return loaded.get(path);
  }

  function readDeclarations(source: string, path: string): Map<string, Declaration> {
    const found = new Map<string, Declaration>();
    for (const match of source.matchAll(/(?:^|\n)[ \t]*(?:export\s+)?type\s+(\w+)\s*(<[^=]*?>)?\s*=\s*/g)) {
      const start = (match.index ?? 0) + match[0].length;
      found.set(match[1] ?? "", {
        body: source.slice(start, declarationEnd(source, start)).trim(),
        file: path,
        generic: match[2] !== undefined,
      });
    }
    for (const match of source.matchAll(/(?:^|\n)[ \t]*(?:export\s+)?interface\s+(\w+)\s*(<[^{]*?>)?\s*(?:extends\s+[^{]+)?\{/g)) {
      const open = (match.index ?? 0) + match[0].length - 1;
      found.set(match[1] ?? "", { body: `{${enclosed(source, open)}}`, file: path, generic: match[2] !== undefined });
    }
    return found;
  }

  function resolveModule(from: string, specifier: string): string | undefined {
    const base = join(dirname(from), specifier);
    return [`${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")].find(
      (candidate) => readSource(candidate) !== undefined,
    );
  }

  function importOf(from: string, name: string): { file: string; name: string } | undefined {
    const source = load(from)?.source ?? "";
    for (const match of source.matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s*from\s*["'](\.[^"']*)["']/g)) {
      for (const specifier of (match[1] ?? "").split(",")) {
        const [original = "", local = original] = specifier.trim().replace(/^type\s+/, "").split(/\s+as\s+/);
        const imported = local === name ? resolveModule(from, match[2] ?? "") : undefined;
        if (imported) return { file: imported, name: original };
      }
    }
    return undefined;
  }

  /** Finds `name` in `from`, in what `from` imports it from, then in the sibling files. */
  function lookup<T>(
    name: string,
    from: string,
    pick: (path: string, name: string) => T | undefined,
    visited: Set<string> = new Set(),
  ): T | undefined {
    if (visited.has(`${from}:${name}`)) return undefined;
    visited.add(`${from}:${name}`);
    const own = pick(from, name);
    if (own !== undefined) return own;
    const imported = importOf(from, name);
    const chased = imported ? lookup(imported.name, imported.file, pick, visited) : undefined;
    if (chased !== undefined) return chased;
    for (const sibling of siblings) {
      const found = sibling === from ? undefined : pick(sibling, name);
      if (found !== undefined) return found;
    }
    return undefined;
  }

  const declarationIn = (path: string, name: string): Declaration | undefined => load(path)?.declarations.get(name);

  const constantIn = (path: string, name: string): { file: string; text: string } | undefined => {
    const source = load(path)?.source;
    const match = source ? new RegExp(`(?:^|\\n)[ \\t]*(?:export\\s+)?const\\s+${name}\\b\\s*(?::[^=]+)?=\\s*`).exec(source) : undefined;
    if (!source || !match) return undefined;
    const start = match.index + match[0].length;
    return { file: path, text: source.slice(start, declarationEnd(source, start)).trim() };
  };

  /**
   * The values of one variant of the cva call stored in `constantName`, as a union. Block
   * comments may sit before the call: `/* @__PURE__ *\/ cva(…)`.
   */
  function variantValues(constantName: string, variant: string, from: string): string | undefined {
    const expression = afterLeadingComments(lookup(constantName, from, constantIn)?.text ?? "");
    if (expression === undefined) return undefined;
    const call = /^cva\s*\(/.exec(expression);
    if (!call) return undefined;
    const config = splitTopLevel(enclosed(expression, call[0].length - 1), ",").find((argument) => argument.startsWith("{"));
    const variants = config ? objectEntries(config).find((entry) => entry.key === "variants") : undefined;
    const values = variants ? objectEntries(variants.value).find((entry) => entry.key === variant) : undefined;
    const keys = values ? objectEntries(values.value).map((entry) => entry.key) : [];
    return keys.length > 0 ? keys.map(literal).join(" | ") : undefined;
  }

  function constantKeys(name: string, from: string): string | undefined {
    const text = lookup(name, from, constantIn)?.text ?? "";
    const keys = text.startsWith("{") ? objectEntries(text).map((entry) => entry.key) : [];
    return keys.length > 0 ? keys.map(literal).join(" | ") : undefined;
  }

  function constantItems(name: string, from: string): string | undefined {
    const text = lookup(name, from, constantIn)?.text ?? "";
    if (!text.startsWith("[")) return undefined;
    return literalUnion(splitTopLevel(enclosed(text, 0), ",").join(" | "));
  }

  /** The type of `key` in the object type or cva variants that `name` stands for. */
  function memberOf(name: string, key: string, from: string, trail: readonly string[], declared: Map<string, string>): string | undefined {
    const declaration = trail.includes(name) ? undefined : lookup(name, from, declarationIn);
    if (!declaration) return undefined;
    const variantProps = VARIANT_PROPS.exec(declaration.body);
    if (variantProps) return variantValues(variantProps[1] ?? "", key, declaration.file);
    const member = parseMembers(readObjectType(declaration.body, 0)?.body ?? "").find((candidate) => candidate.name === key);
    const type = member ? expand(member.type, declaration.file, [...trail, name], declared).replace(/;\s*}/g, " }") : undefined;
    return type !== undefined && type.length <= MAX_MEMBER_LENGTH ? type : undefined;
  }

  /** What an alias of literals stands for, or undefined when it should stay named. */
  function aliasOf(name: string, from: string, trail: readonly string[], declared: Map<string, string>): string | undefined {
    const declaration = trail.includes(name) ? undefined : lookup(name, from, declarationIn);
    if (!declaration || declaration.generic || /[{}]/.test(declaration.body)) return undefined;
    const union = literalUnion(expand(declaration.body, declaration.file, [...trail, name], declared));
    return union !== undefined && union.length <= MAX_UNION_LENGTH ? union : undefined;
  }

  function record(text: string, from: string, declared: Map<string, string>): void {
    scanCode(text, (code) => {
      for (const match of code.matchAll(TYPE_NAME)) {
        const name = match[1] ?? "";
        const declaration = declared.has(name) ? undefined : lookup(name, from, declarationIn);
        if (declaration) declared.set(name, declaration.file);
      }
    });
  }

  function expand(text: string, from: string, trail: readonly string[], declared: Map<string, string>): string {
    if (trail.length > MAX_DEPTH) return text;
    let out = text.replace(
      /VariantProps<\s*typeof\s+(\w+)\s*>\s*\[\s*["'](\w+)["']\s*\]/g,
      (whole: string, constantName: string, key: string) => variantValues(constantName, key, from) ?? whole,
    );
    out = out.replace(
      /(?<![.\w])([A-Z]\w*)\s*\[\s*["'](\w+)["']\s*\]/g,
      (whole: string, name: string, key: string, offset: number, source: string) => {
        const member = memberOf(name, key, from, trail, declared);
        return member === undefined ? whole : parenthesize(member, source.slice(0, offset), source.slice(offset + whole.length));
      },
    );
    out = out.replace(/keyof\s+typeof\s+(\w+)/g, (whole: string, name: string) => constantKeys(name, from) ?? whole);
    out = out.replace(
      /\(?\s*typeof\s+(\w+)\s*\)?\s*\[\s*number\s*\]/g,
      (whole: string, name: string) => constantItems(name, from) ?? whole,
    );
    out = out.replace(/NonNullable<([^<>]*)>/g, (whole: string, inner: string) =>
      /\w\s*\[\s*["']/.test(inner) ? whole : splitTopLevel(inner, "|").filter((member) => member !== "null" && member !== "undefined").join(" | "),
    );
    out = outsideStrings(out, (code) =>
      code.replace(TYPE_NAME, (whole: string, name: string, offset: number) => {
        const after = code.slice(offset + whole.length);
        const union = /^\s*</.test(after) ? undefined : aliasOf(name, from, trail, declared);
        return union === undefined ? whole : parenthesize(union, code.slice(0, offset), after);
      }),
    );
    record(out, from, declared);
    return out;
  }

  return (type: string): TypeResolution => {
    const declared = new Map<string, string>();
    const text = expand(type, file, [], declared).trim();
    const present = new Set<string>();
    scanCode(text, (code) => {
      for (const match of code.matchAll(TYPE_NAME)) present.add(match[1] ?? "");
    });
    return { declared: Object.fromEntries([...declared].filter(([name]) => present.has(name))), text };
  };
}

/** Cuts `text` at the names in `names`, so the caller can link them. Names inside string literals stay in the text. */
export function splitReferences(text: string, names: readonly string[]): TypePart[] {
  const cuts: Array<{ end: number; name: string; start: number }> = [];
  scanCode(text, (code, offset) => {
    for (const match of code.matchAll(TYPE_NAME)) {
      const name = match[1] ?? "";
      if (names.includes(name)) cuts.push({ end: offset + (match.index ?? 0) + name.length, name, start: offset + (match.index ?? 0) });
    }
  });
  const parts: TypePart[] = [];
  let last = 0;
  for (const cut of cuts) {
    if (cut.start > last) parts.push({ text: text.slice(last, cut.start) });
    parts.push({ reference: cut.name, text: cut.name });
    last = cut.end;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}
