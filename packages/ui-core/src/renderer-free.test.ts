import { readdirSync, readFileSync } from "node:fs";

const packageDirectory = new URL("../", import.meta.url);

/** Every non-test source file under `src`, relative to the package. */
const sourceFiles = readdirSync(new URL("src/", packageDirectory), {
  recursive: true,
  withFileTypes: true,
})
  .filter(
    (entry) =>
      entry.isFile() &&
      entry.name.endsWith(".ts") &&
      !entry.name.endsWith(".test.ts"),
  )
  .map((entry) =>
    `${entry.parentPath.slice(new URL("src/", packageDirectory).pathname.length)}/${entry.name}`.replace(
      /^\//,
      "",
    ),
  );

/** Module specifiers a file imports or re-exports from. */
const specifiers = (source: string): string[] =>
  [...source.matchAll(/\b(?:from|import)\s*\(?\s*["']([^"']+)["']/g)].map(
    (match) => match[1] ?? "",
  );

describe("@vllnt/ui-core stays renderer-free", () => {
  it("has source files to check", () => {
    expect(sourceFiles).toContain("index.ts");
    expect(sourceFiles).toContain("generated/design-tokens.ts");
  });

  it.each(sourceFiles)("%s imports only relative modules", (file) => {
    const source = readFileSync(
      new URL(`src/${file}`, packageDirectory),
      "utf8",
    );
    expect(
      specifiers(source).filter((specifier) => !specifier.startsWith(".")),
    ).toEqual([]);
  });

  it("declares no runtime or peer dependencies", () => {
    const manifest = JSON.parse(
      readFileSync(new URL("package.json", packageDirectory), "utf8"),
    ) as Record<string, unknown>;
    expect(manifest.dependencies).toBeUndefined();
    expect(manifest.peerDependencies).toBeUndefined();
    expect(manifest.optionalDependencies).toBeUndefined();
  });
});
