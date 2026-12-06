/**
 * The generated props tables of a component docs page sit between two marker comments, so
 * `generate-docs --api-only` can refresh them without touching the hand-written text around
 * them. The markers are MDX comments: Storybook drops them, and `scripts/agent-docs.mjs`
 * drops them from the packed Markdown.
 */

export const API_TABLE_START = "{/* api-table:start */}";
export const API_TABLE_END = "{/* api-table:end */}";

export type ApiRefresh = { changed: boolean; mdx: string } | { reason: string };

/** `block` between the two markers, as written into a page. */
export function wrapApiTable(block: string): string {
  return `${API_TABLE_START}\n\n${block}\n\n${API_TABLE_END}`;
}

/**
 * Where the `<Controls />` line of the `## API Reference` section ends (`at`) and where the
 * section ends, or why the page has no such place.
 */
function afterControls(mdx: string): { at: number; sectionEnd: number } | string {
  const heading = /^## API Reference[ \t]*$/m.exec(mdx);
  if (!heading) return "no `## API Reference` section";
  const sectionStart = heading.index + heading[0].length;
  const nextHeading = /^## /m.exec(mdx.slice(sectionStart));
  const sectionEnd = nextHeading ? sectionStart + nextHeading.index : mdx.length;
  const controls = /^<Controls \/>[ \t]*$/m.exec(mdx.slice(sectionStart, sectionEnd));
  if (!controls) return "no `<Controls />` in the API Reference section";
  return { at: sectionStart + controls.index + controls[0].length, sectionEnd };
}

/**
 * Puts `block` into the page's `## API Reference` section.
 *
 * - With markers: replaces what sits between them.
 * - Without markers: wraps the block in markers right after `<Controls />`, replacing what
 *   followed it, but only when that was nothing, `###` headings and lines the generator
 *   writes (`isGeneratedLine`, asked for every table line). Any other line is hand-written
 *   text, so the page is left alone and the reason is returned.
 */
export function refreshApiTable(
  mdx: string,
  block: string,
  isGeneratedLine: (line: string) => boolean,
): ApiRefresh {
  const wrapped = wrapApiTable(block);
  const start = mdx.indexOf(API_TABLE_START);
  const end = mdx.indexOf(API_TABLE_END);

  if (start !== -1 || end !== -1) {
    const single =
      start !== -1 &&
      end > start &&
      mdx.indexOf(API_TABLE_START, start + 1) === -1 &&
      mdx.indexOf(API_TABLE_END, end + 1) === -1;
    if (!single) return { reason: "api-table markers are not one start/end pair" };
    const next = mdx.slice(0, start) + wrapped + mdx.slice(end + API_TABLE_END.length);
    return { changed: next !== mdx, mdx: next };
  }

  const place = afterControls(mdx);
  if (typeof place === "string") return { reason: place };

  const generatedShape = (line: string): boolean =>
    line.trim() === "" || line.startsWith("### ") || (line.startsWith("|") && isGeneratedLine(line));
  const handWritten = mdx
    .slice(place.at, place.sectionEnd)
    .split("\n")
    .find((line) => !generatedShape(line));
  if (handWritten !== undefined) {
    return { reason: `hand-written text in the API Reference section: ${handWritten.trim().slice(0, 50)}` };
  }

  const before = mdx.slice(0, place.at);
  const after = mdx.slice(place.sectionEnd);
  const next = `${before}\n\n${wrapped}\n${after === "" ? "" : `\n${after}`}`;
  return { changed: next !== mdx, mdx: next };
}

export const API_PROPS_START = "{/* api-props:start */}";
export const API_PROPS_END = "{/* api-props:end */}";

/**
 * Keeps the `Props: \`XProps\`` line of a page whose props table is hand-written, so the refresh
 * names the importable type without touching the table and its descriptions. The line sits
 * between its own markers, right after `<Controls />`.
 *
 * - With api-table markers: nothing to do, the table block holds the line.
 * - With api-props markers: replaces what sits between them, or removes them when `line` is "".
 * - Without markers: puts them and the line after `<Controls />`, when `line` is not "".
 */
export function refreshPropsLine(mdx: string, line: string): ApiRefresh {
  if (mdx.includes(API_TABLE_START)) return { changed: false, mdx };
  const start = mdx.indexOf(API_PROPS_START);
  const end = mdx.indexOf(API_PROPS_END);
  const wrapped = `${API_PROPS_START}\n\n${line}\n\n${API_PROPS_END}`;

  if (start !== -1 || end !== -1) {
    const single =
      start !== -1 &&
      end > start &&
      mdx.indexOf(API_PROPS_START, start + 1) === -1 &&
      mdx.indexOf(API_PROPS_END, end + 1) === -1;
    if (!single) return { reason: "api-props markers are not one start/end pair" };
    const after = mdx.slice(end + API_PROPS_END.length);
    const next = line ? mdx.slice(0, start) + wrapped + after : mdx.slice(0, start) + after.replace(/^\n\n/, "");
    return { changed: next !== mdx, mdx: next };
  }
  if (!line) return { changed: false, mdx };

  const place = afterControls(mdx);
  if (typeof place === "string") return { reason: place };
  return { changed: true, mdx: `${mdx.slice(0, place.at)}\n\n${wrapped}${mdx.slice(place.at)}` };
}

const TYPE_DEFINITIONS = /^## Type Definitions[ \t]*$/m;
/** A field line the generator writes inside a type block: `  name?: type`. */
const FIELD_LINE = /^  ([\w$-]+)\??: /;
const TYPE_LINE = /^type (\w+) = \{$/;

/**
 * Where a comment opened by `marker` (`//` or `/*`) starts in a code line, or -1. A marker inside
 * quotes (`"https://…"`) is not one.
 */
function commentStart(line: string, marker: "//" | "/*" = "//"): number {
  let quote = "";
  for (let index = 0; index < line.length; index++) {
    const char = line[index];
    if (quote) {
      if (char === "\\") index++;
      else if (char === quote) quote = "";
    } else if (char === '"' || char === "'" || char === "`") {
      quote = char;
    } else if (char === marker[0] && line[index + 1] === marker[1]) {
      return index;
    }
  }
  return -1;
}

/** Whether a code line has a block comment (`/*`) before any `//` comment. */
function isBlockCommented(line: string): boolean {
  const block = commentStart(line, "/*");
  const comment = commentStart(line);
  return block !== -1 && (comment === -1 || block < comment);
}

/** Whether each field of a rendered section has a comment, keyed `Type.field`. */
function fieldComments(block: string): Map<string, boolean> {
  const comments = new Map<string, boolean>();
  let typeName = "";
  for (const line of block.split("\n")) {
    typeName = TYPE_LINE.exec(line)?.[1] ?? typeName;
    const field = FIELD_LINE.exec(line)?.[1];
    if (field) comments.set(`${typeName}.${field}`, commentStart(line) !== -1);
  }
  return comments;
}

/**
 * Rewrites the page's `## Type Definitions` section with `render(names)`: the generated
 * section (heading included) for the types the page already documents, so a refresh never
 * adds a type, or `""` when none of them is left, which removes the section.
 *
 * The section is generator output: `###` headings, a `tsx` code block per type and field
 * tables. A code block holds `type Name = {`, field lines (`  name?: type`) and `}`. The
 * generator copies a field's `//` comment from the source, so a field line with one counts
 * when the new section has a comment on the same field, or no longer has the field. When the
 * new section has the field without a comment, the comment is the page's own. The generator
 * never writes block comments (`/*`), so a field line with one is always the page's own. `//`
 * and `/*` inside quotes are part of a string type, not a comment. The section is replaced only when every line
 * is one of those (`isGeneratedLine`, asked for every table line). Any other line, such as a
 * comment written into a block by hand, is hand-written text, so the page is left alone and
 * the reason is returned. A page without the section is left as is.
 * The blank lines that ended the section stay, so a refresh changes only the section itself.
 */
export function refreshTypeDefinitions(
  mdx: string,
  render: (names: string[]) => string,
  isGeneratedLine: (line: string) => boolean,
): ApiRefresh {
  const heading = TYPE_DEFINITIONS.exec(mdx);
  if (!heading) return { changed: false, mdx };
  const bodyStart = heading.index + heading[0].length;
  const nextHeading = /^## /m.exec(mdx.slice(bodyStart));
  const sectionEnd = nextHeading ? bodyStart + nextHeading.index : mdx.length;

  const lines = mdx.slice(bodyStart, sectionEnd).split("\n");
  const block = render(lines.filter((line) => line.startsWith("### ")).map((line) => line.slice(4).trim()));
  const rendered = fieldComments(block);
  let inCode = false;
  let typeName = "";
  for (const [index, line] of lines.entries()) {
    const field = inCode ? FIELD_LINE.exec(line)?.[1] : undefined;
    if (line.startsWith("```")) {
      inCode = !inCode;
      if (inCode && line !== "```tsx") {
        return { reason: `hand-written code in the Type Definitions section: ${line.trim().slice(0, 50)}` };
      }
    } else if (inCode && lines[index - 1] === "```tsx") {
      typeName = TYPE_LINE.exec(line)?.[1] ?? "";
      if (!typeName) return { reason: `hand-written code in the Type Definitions section: ${line.trim().slice(0, 50)}` };
    } else if (inCode && line !== "}" && !field) {
      return { reason: `hand-written code in the Type Definitions section: ${line.trim().slice(0, 50)}` };
    } else if (field && isBlockCommented(line)) {
      return { reason: `a block comment the generator does not write in the Type Definitions section: ${line.trim().slice(0, 50)}` };
    } else if (field && commentStart(line) !== -1 && rendered.get(`${typeName}.${field}`) === false) {
      return { reason: `a comment the source does not have in the Type Definitions section: ${line.trim().slice(0, 50)}` };
    } else if (!inCode && line.trim() !== "" && !line.startsWith("### ") && !(line.startsWith("|") && isGeneratedLine(line))) {
      return { reason: `hand-written text in the Type Definitions section: ${line.trim().slice(0, 50)}` };
    }
  }

  const after = mdx.slice(sectionEnd);
  const before = mdx.slice(0, heading.index);
  const gap = /\n*$/.exec(mdx.slice(bodyStart, sectionEnd))?.[0] || (after === "" ? "\n" : "\n\n");
  const next = block ? `${before}${block}${gap}${after}` : `${before.trimEnd()}${gap}${after}`;
  return { changed: next !== mdx, mdx: next };
}
