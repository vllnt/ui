import { fileURLToPath } from "node:url";

import ts from "typescript";

const packageDirectory = fileURLToPath(new URL("../", import.meta.url));
const sample = `${packageDirectory}src/sample.ts`;

/**
 * Files that called an API newer than ES2020 before this guard. tsup builds
 * for `es2020` and leaves such calls as written, so they throw in older
 * browsers. Fix one, then take it off the list. A file not on the list may
 * call none.
 */
const BEFORE_THE_GUARD = new Set(["src/json-patch.ts"]);

const { config }: { config?: unknown } = ts.readConfigFile(
  `${packageDirectory}tsconfig.build.json`,
  (path) => ts.sys.readFile(path),
);
const build = ts.parseJsonConfigFileContent(config, ts.sys, packageDirectory);

type Problem = { readonly file: string; readonly message: string };

/**
 * What TypeScript reports when it checks the build's own files against the
 * ES2020 library instead of the one the tsconfig names. The build passes with
 * its own library, so every problem here is an API newer than ES2020.
 * @param files - The files to check.
 * @param texts - Replacement text by file name, for files that do not exist.
 */
function newerThanEs2020(
  files: readonly string[],
  texts: Readonly<Record<string, string>> = {},
): readonly Problem[] {
  const options = { ...build.options, lib: ["lib.es2020.d.ts"] };
  const host = ts.createCompilerHost(options);
  const read = host.getSourceFile.bind(host);
  host.getSourceFile = (name, languageVersion, onError) => {
    const text = texts[name];
    return text === undefined
      ? read(name, languageVersion, onError)
      : ts.createSourceFile(name, text, languageVersion);
  };
  return ts
    .getPreEmitDiagnostics(ts.createProgram([...files], options, host))
    .map(({ file, messageText }) => ({
      file: file?.fileName.slice(packageDirectory.length) ?? "",
      message: ts.flattenDiagnosticMessageText(messageText, " "),
    }));
}

const scanned = newerThanEs2020(build.fileNames);

const declarations =
  "declare const items: number[]; declare const text: string; declare const map: object; declare const key: string; declare const isDone: (n: number) => boolean; declare const value: unknown;\n";

function check(code: string): readonly Problem[] {
  return newerThanEs2020([sample], {
    [sample]: `${declarations}export const result = ${code};`,
  });
}

describe("runtime source", () => {
  it.each([
    ["Object.hasOwn(map, key)", "hasOwn"],
    ["items.at(-1)", "at"],
    ['text.replaceAll("a", "b")', "replaceAll"],
    ["items.findLast(isDone)", "findLast"],
    ["items.toSorted()", "toSorted"],
    ["structuredClone(value)", "structuredClone"],
  ])("sees %s", (code, name) => {
    const messages = check(code).map(({ message }) => message);
    expect(messages.join("\n")).toContain(`'${name}'`);
  });

  it.each([
    "Object.keys(map)",
    "Object.entries(map)",
    "items.find(isDone)",
    "items.flatMap((n) => [n, n])",
    "Array.from(items)",
    "Number.isFinite(items.length)",
    'text.replace(/a/g, "b")',
    "text.normalize('NFC').match(/[\\p{L}]+/gu)",
  ])("leaves %s alone", (code) => {
    expect(check(code)).toEqual([]);
  });

  it("checks the files the build compiles, and no test", () => {
    expect(build.fileNames.length).toBeGreaterThan(5);
    expect(build.fileNames.filter((name) => name.includes(".test."))).toEqual(
      [],
    );
    expect(
      build.fileNames.some((name) => name.endsWith("/src/spatial.ts")),
    ).toBe(true);
  });

  it("uses no API newer than the es2020 build target, but in the files listed before the guard", () => {
    expect(scanned.filter(({ file }) => !BEFORE_THE_GUARD.has(file))).toEqual(
      [],
    );
  });

  it("lists only files that still need the exception", () => {
    const flagged = new Set(scanned.map(({ file }) => file));
    expect([...BEFORE_THE_GUARD].filter((file) => !flagged.has(file))).toEqual(
      [],
    );
  });
});
