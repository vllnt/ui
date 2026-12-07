/**
 * Regex-based helpers shared by the Storybook scripts (generate-stories,
 * generate-docs, verify-stories) to read component source files.
 */

import { existsSync, readdirSync, statSync } from "fs";
import { join } from "path";

/** Atomic Design level folders under `src/components`, lowest level first. */
export const COMPONENT_LEVELS = ["atoms", "molecules", "organisms", "templates"] as const;

export interface ComponentDirectory {
  name: string;
  path: string;
}

const listDirectories = (directory: string): string[] =>
  readdirSync(directory).filter((entry) => statSync(join(directory, entry)).isDirectory());

/**
 * Every component folder (`<componentsDir>/<level>/<name>/`), sorted by name.
 */
export function listComponentDirectories(componentsDir: string): ComponentDirectory[] {
  return COMPONENT_LEVELS.map((level) => join(componentsDir, level))
    .filter((levelDirectory) => existsSync(levelDirectory))
    .flatMap((levelDirectory) =>
      listDirectories(levelDirectory).map((name) => ({ name, path: join(levelDirectory, name) })),
    )
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

export interface VariantInfo {
  name: string;
  values: string[];
  defaultValue?: string;
}

export interface PropInfo {
  name: string;
  type: string;
  required: boolean;
  /** The `//` comments written on the member's own lines (`input?: number; // per 1M tokens`), joined with `; `. */
  comment?: string;
}

export function toPascalCase(str: string): string {
  return str
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("");
}

/** Reads template text and whole interpolations, including their nested literals and braces. */
function templateLiteralEnd(source: string, index: number): number {
  const segment = /(?:\\[\s\S]|[^`\\$]|\$(?!\{))*(`|\$\{|$)/y;
  segment.lastIndex = index + 1;
  const match = segment.exec(source);
  if (!match) return source.length;
  const end = segment.lastIndex - 1;
  if (match[1] === "`") return end;
  if (match[1] !== "${") return source.length;
  const body = extractTypeBlock(source, end);
  const close = end + body.length + 1;
  return source[close] === "}"
    ? templateLiteralEnd(source, close)
    : source.length;
}

/**
 * When a string or a `/* … *\/` or `// …` comment starts at `index`, the index of its last
 * character (`source.length` when it never ends); otherwise `index`. A scan takes linear time,
 * even for a long unclosed comment or string.
 */
export function skipCommentOrString(source: string, index: number): number {
  const char = source[index];
  const next = source[index + 1];
  let end = index;
  if (char === "`") return templateLiteralEnd(source, index);
  if (char === '"' || char === "'") {
    const literal = new RegExp(
      String.raw`^(?:\\[\s\S]|[^${char}\\])*${char}`,
    ).exec(source.slice(index + 1));
    end = literal ? index + literal[0].length : -1;
  } else if (char === "/" && next === "*") {
    const close = source.indexOf("*/", index + 2);
    end = close === -1 ? -1 : close + 1;
  } else if (char === "/" && next === "/") end = source.indexOf("\n", index);
  return end === -1 ? source.length : end;
}

/**
 * Returns the body between `startIndex`'s first `{` and its matching `}`. Braces inside strings
 * and comments do not count, so `({ a /* }: Wrong *\/ }: XProps)` gives ` a /* }: Wrong *\/ `.
 */
export function extractTypeBlock(source: string, startIndex: number): string {
  let depth = 0;
  let blockStart = -1;

  for (let i = startIndex; i < source.length; i++) {
    const skipped = skipCommentOrString(source, i);
    if (skipped !== i) {
      i = skipped;
      continue;
    }
    if (source[i] === "{") {
      if (depth === 0) blockStart = i + 1;
      depth++;
    }

    if (source[i] === "}") {
      depth--;
      if (depth === 0) return source.slice(blockStart, i);
    }
  }

  return "";
}

/** Lines that start outside brackets, comments and string literals. */
function topLevelPropertyLines(block: string): string[] {
  let depth = 0;
  let cursor = 0;
  let lineStart = 0;
  return block.split("\n").filter((line) => {
    const topLevel = depth === 0 && cursor <= lineStart;
    const offsets = Array.from({ length: line.length }, (_, offset) => offset);
    depth = offsets.reduce((currentDepth, offset) => {
      const index = lineStart + offset;
      const char = block[index];
      if (index < cursor) return currentDepth;
      const skipped = skipCommentOrString(block, index);
      cursor = skipped + 1;
      if (skipped !== index) return currentDepth;
      if (char === "{") return currentDepth + 1;
      if (char === "}") return currentDepth - 1;
      return currentDepth + bracketStep(block, index);
    }, depth);
    lineStart += line.length + 1;
    return topLevel;
  });
}

/** Parses one-line `name?: type;` members at depth zero of a type/interface body. */
export function parsePropsFromBlock(block: string): PropInfo[] {
  const props: PropInfo[] = [];

  for (const line of topLevelPropertyLines(block)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("//") || trimmed.startsWith("/*")) continue;

    const match = trimmed.match(/^(\w+)(\??)\s*:\s*(.+?)\s*;?\s*$/);
    if (!match) continue;

    const name = match[1] ?? "";
    const required = match[2] !== "?";
    const type = (match[3] ?? "").trim().replace(/[;,]$/, "");

    if (name && type) {
      props.push({ name, required, type });
    }
  }

  return props;
}

const MEMBER = /^(?:readonly\s+)?(\w+|"[^"]+"|'[^']+')(\??)\s*:\s*([\s\S]+)$/;

/**
 * Parses the members of a type/interface body, including members that span lines: a union
 * written one `| "x"` per line, a function type with its parameters on separate lines, a
 * type that starts on the line after the name. A member ends at `;` or `,` outside
 * brackets, or at a line end that leaves it complete. Block comments and `//` comments on a
 * line of their own are skipped. A `//` comment on a member's own lines is kept as its
 * `comment`, so the docs show what the source says (`pricing` keeps "per 1M tokens").
 */
export function parseMembers(block: string): PropInfo[] {
  const members: { comments: string[]; text: string }[] = [];
  let current = "";
  let comments: string[] = [];
  let depth = 0;
  let lastFlush = -1;
  const flush = (at: number): void => {
    if (current.trim()) {
      members.push({ comments, text: current.trim() });
      lastFlush = at;
    }
    current = "";
    comments = [];
  };

  for (let i = 0; i < block.length; i++) {
    const char = block[i] ?? "";
    if (char === "/" && block[i + 1] === "*") {
      const close = block.indexOf("*/", i + 2);
      i = close === -1 ? block.length : close + 1;
    } else if (char === "/" && block[i + 1] === "/") {
      const lineEnd = block.indexOf("\n", i);
      const text = block.slice(i + 2, lineEnd === -1 ? undefined : lineEnd).trim();
      const previous = members.at(-1);
      if (text && current.trim()) comments.push(text);
      else if (text && previous && !block.slice(lastFlush, i).includes("\n")) previous.comments.push(text);
      i = lineEnd === -1 ? block.length : lineEnd - 1;
    } else if (char === '"' || char === "'" || char === "`") {
      const close = block.indexOf(char, i + 1);
      const stop = close === -1 ? block.length - 1 : close;
      current += block.slice(i, stop + 1);
      i = stop;
    } else if ((char === ";" || char === ",") && depth <= 0) {
      flush(i);
    } else if (char === "\n" && depth <= 0) {
      const continues = /^\s*[|&]/.test(block.slice(i + 1)) || /(?:[|&:]|=>)$/.test(current.trim());
      if (current.includes(":") && !continues) flush(i);
      else current += " ";
    } else {
      current += char;
      if (char === "{") depth++;
      else if (char === "}") depth--;
      else depth += bracketStep(block, i);
    }
  }
  flush(block.length);

  const props: PropInfo[] = [];
  for (const { comments: memberComments, text: member } of members) {
    const match = MEMBER.exec(member);
    if (!match) continue;
    const name = (match[1] ?? "").replace(/^["']|["']$/g, "");
    const type = (match[3] ?? "")
      .replace(/\s+/g, " ")
      .replace(/^[|&]\s*/, "")
      .replace(/\(\s+/g, "(")
      .replace(/,\s*\)/g, ")")
      .trim();
    const comment = [...new Set(memberComments)].join("; ");
    if (name && type) props.push({ name, required: match[2] !== "?", type, ...(comment ? { comment } : {}) });
  }
  return props;
}

function findClosingBrace(source: string, openPos: number): number {
  let depth = 1;

  for (let i = openPos; i < source.length; i++) {
    if (source[i] === "{") depth++;
    if (source[i] === "}") {
      depth--;
      if (depth === 0) return i;
    }
  }

  return openPos;
}

/**
 * Extracts CVA variant names and values. `valueKeyPattern` decides which
 * `key: …` entries count as variant values (callers differ on `key,`).
 */
export function extractVariants(
  source: string,
  valueKeyPattern = /(\w+)\s*:\s*['"`]/g,
): VariantInfo[] {
  const variants: VariantInfo[] = [];
  if (!source.includes("cva(")) return variants;

  const defaultsMatch = source.match(/defaultVariants\s*:\s*\{([^}]+)\}/s);
  const defaults: Record<string, string> = {};
  if (defaultsMatch?.[1]) {
    for (const match of defaultsMatch[1].matchAll(/(\w+)\s*:\s*['"](\w+)['"]/g)) {
      if (match[1] && match[2]) defaults[match[1]] = match[2];
    }
  }

  const variantsStartMatch = source.match(/variants\s*:\s*\{/);
  if (!variantsStartMatch || variantsStartMatch.index === undefined) return variants;

  const variantsStartPos = variantsStartMatch.index + variantsStartMatch[0].length;
  const variantsBlock = source.slice(
    variantsStartPos,
    findClosingBrace(source, variantsStartPos),
  );

  for (const typeMatch of variantsBlock.matchAll(/(\w+)\s*:\s*\{/g)) {
    const variantName = typeMatch[1];
    const typeStartPos = (typeMatch.index ?? 0) + typeMatch[0].length;
    const typeContent = variantsBlock.slice(
      typeStartPos,
      findClosingBrace(variantsBlock, typeStartPos),
    );
    const values: string[] = [];

    for (const keyMatch of typeContent.matchAll(valueKeyPattern)) {
      if (keyMatch[1]) values.push(keyMatch[1]);
    }

    if (values.length > 0 && variantName) {
      variants.push({ defaultValue: defaults[variantName], name: variantName, values });
    }
  }

  return variants;
}

/** The variant names of the cva call stored in `const <constant> = …`, in source order. */
export function cvaVariantNames(source: string, constant: string): string[] {
  const declaration = new RegExp(String.raw`\bconst\s+${constant}\s*=`).exec(source);
  if (!declaration) return [];
  const start = declaration.index + declaration[0].length;
  return extractVariants(source.slice(start, declarationEnd(source, start))).map((variant) => variant.name);
}

export interface ObjectTypeDeclaration {
  /** Members of the own object literal. */
  body: string;
  /** Text between `=` and the literal, e.g. `Omit<A, "x"> &`. */
  head: string;
  /** Text after the literal to the end of the declaration, e.g. `& React.HTMLAttributes<HTMLSpanElement>`. */
  tail: string;
}

const STATEMENT_START = /^\s*(?:async|class|const|declare|export|function|import|interface|let|type)\b/;

/** Moves the bracket depth for `<`, `(`, `[` and their closers; `=>` is not a closer. */
export function bracketStep(source: string, index: number): number {
  const char = source[index];
  if (char === "<" || char === "(" || char === "[") return 1;
  if (char === ")" || char === "]" || (char === ">" && source[index - 1] !== "=")) return -1;
  return 0;
}

/** Index where the declaration that starts at `from` ends: a `;` or a new statement, outside brackets. */
export function declarationEnd(source: string, from: number): number {
  let depth = 0;
  for (let i = from; i < source.length; i++) {
    const char = source[i];
    if (char === "{") depth++;
    else if (char === "}") depth--;
    else if (char === ";" && depth <= 0) return i;
    else if (char === "\n" && depth <= 0 && STATEMENT_START.test(source.slice(i + 1, i + 24))) return i;
    else depth += bracketStep(source, i);
  }
  return source.length;
}

/**
 * Reads `type Name = <bases> & { ... } & <bases>` from the index just after the `=`. The own
 * object literal is the first `{` outside brackets, so `Omit<A, "x"> & { ... }` and
 * `{ ... } & B` both work. Returns undefined for aliases without an object literal.
 */
export function readObjectType(source: string, start: number): ObjectTypeDeclaration | undefined {
  let depth = 0;
  for (let i = start; i < source.length; i++) {
    const char = source[i];
    if (char === '"' || char === "'" || char === "`") {
      const close = source.indexOf(char, i + 1);
      if (close === -1) return undefined;
      i = close;
    } else if (char === "{" && depth <= 0) {
      const body = extractTypeBlock(source, i);
      if (!body) return undefined;
      const tailStart = i + body.length + 2;
      const tailEnd = declarationEnd(source, tailStart);
      return {
        body,
        head: source.slice(start, i).trim(),
        tail: source.slice(tailStart, tailEnd).trim(),
      };
    } else if (char === ";" && depth <= 0) {
      return undefined;
    } else if (char === "\n" && depth <= 0 && STATEMENT_START.test(source.slice(i + 1, i + 24))) {
      return undefined;
    } else {
      depth += bracketStep(source, i);
    }
  }
  return undefined;
}

/**
 * One sentence naming what a props type takes besides its own props, read from the
 * bases around the literal: `all native <div> element props`, `the props of DialogRoot`, and for
 * `VariantProps<typeof xVariants>` the variant props `variantNames("xVariants")` gives.
 */
export function describeAccepted(
  allBases: string,
  variantNames: (constant: string) => string[] = () => [],
): string | undefined {
  const parts: string[] = [];
  const add = (text: string): void => {
    if (!parts.includes(text)) parts.push(text);
  };
  let bases = allBases;
  // Each key follows a mandatory `|`, so a run of spaces can be read one way only and a
  // pattern that does not close fails in linear time.
  const quoted = String.raw`["'][^"']*["']`
  const picks = new RegExp(String.raw`\bPick<\s*(\w+)\s*,\s*(?:\|\s*)?(${quoted}(?:\s*\|\s*${quoted})*)\s*>`, 'g')
  for (const pick of allBases.matchAll(picks)) {
    const keys = [...(pick[2] ?? "").matchAll(/["']([^"']*)["']/g)].map((key) => `\`${key[1]}\``);
    const last = keys.pop();
    add(`the ${keys.length > 0 ? `${keys.join(", ")} and ` : ""}${last} ${keys.length > 0 ? "props" : "prop"} of \`${pick[1]}\``);
    bases = bases.replace(pick[0], "");
  }
  const all = /\bOmit</.test(bases) ? "the other" : "all";
  for (const match of bases.matchAll(/ComponentProps(?:WithoutRef|WithRef)?<\s*["'](\w+)["']/g)) {
    add(`${all} native \`<${match[1]}>\` element props`);
  }
  for (const match of bases.matchAll(/\b\w*Attributes<\s*(HTML\w*Element)\s*>/g)) {
    add(`${all} native \`${match[1]}\` attributes`);
  }
  for (const match of bases.matchAll(/typeof\s+([A-Z]\w*)/g)) {
    add(`${all === "all" ? "the" : all} props of \`${match[1]}\``);
  }
  for (const match of bases.matchAll(/\b([A-Z]\w*Props)\b(?!\s*<)/g)) {
    add(`${all === "all" ? "the" : all} props of \`${match[1]}\``);
  }
  for (const match of bases.matchAll(/\bVariantProps<\s*typeof\s+(\w+)\s*>/g)) {
    const names = variantNames(match[1] ?? "").map((name) => `\`${name}\``);
    const last = names.pop();
    if (!last) add(`the variant props of \`${match[1]}\``);
    else add(`the variant ${names.length > 0 ? `props ${names.join(", ")} and` : "prop"} ${last}`);
  }
  if (parts.length === 0) return undefined;
  const last = parts.pop();
  return `Also accepts ${parts.length > 0 ? `${parts.join(", ")} and ` : ""}${last}.`;
}

/** PascalCase value exports (`export { A, B as C }`, `export const|function A`). */
export function extractExports(
  source: string,
  { includeDefault = false }: { includeDefault?: boolean } = {},
): string[] {
  const exports: string[] = [];

  for (const match of source.matchAll(/export\s*\{\s*([^}]+)\s*\}/g)) {
    if (!match[1]) continue;
    for (const rawName of match[1].split(",")) {
      const trimmed = rawName.trim();
      if (trimmed.startsWith("type ")) continue;
      const name = trimmed.split(/\s+as\s+/)[0]?.trim() ?? "";
      if (name.length > 0 && /^[A-Z]/.test(name)) exports.push(name);
    }
  }

  for (const match of source.matchAll(/export\s+(?:const|function)\s+([A-Z]\w+)/g)) {
    if (match[1]) exports.push(match[1]);
  }

  if (includeDefault) {
    const defaultExport = source.match(/export\s+default\s+([A-Z]\w+)/);
    if (defaultExport?.[1]) exports.push(defaultExport[1]);
  }

  return [...new Set(exports)];
}
