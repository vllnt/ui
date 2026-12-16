import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { basename } from "node:path";
import { fileURLToPath } from "node:url";

const packageUrl = new URL("../package.json", import.meta.url);
const packageDirectory = new URL("../", import.meta.url);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const readRecord = (value: unknown, name: string): Record<string, unknown> => {
  if (!isRecord(value)) throw new TypeError(`${name} is not an object.`);
  return value;
};

const manifest = readRecord(
  JSON.parse(readFileSync(packageUrl, "utf8")),
  "package.json",
);
const exportsMap = readRecord(manifest.exports, "package.json exports");
const publishExports = readRecord(
  readRecord(manifest.publishConfig, "package.json publishConfig").exports,
  "package.json publishConfig.exports",
);
const files = Array.isArray(manifest.files) ? manifest.files : [];

/** Subpaths that point at a file of the package, as `[subpath, file]`. */
const fileSubpaths: readonly (readonly [subpath: string, file: string])[] = [
  ["./package.json", "package.json"],
  ["./tokens.json", "tokens.json"],
  ["./tokens.schema.json", "tokens.schema.json"],
  ["./contracts.json", "component-contracts.json"],
  ["./contracts.schema.json", "component-contracts.schema.json"],
];

describe("package manifest", () => {
  it("lists the same subpaths in exports and in publishConfig.exports", () => {
    expect(Object.keys(publishExports).sort()).toEqual(
      Object.keys(exportsMap).sort(),
    );
  });

  it.each(fileSubpaths)("exports %s as the file %s", (subpath, file) => {
    expect(exportsMap[subpath]).toBe(`./${file}`);
    expect(publishExports[subpath]).toBe(`./${file}`);
    expect(existsSync(new URL(file, packageDirectory))).toBe(true);
    if (file !== "package.json") expect(files).toContain(file);
  });

  it.each(fileSubpaths)(
    "resolves the %s subpath through the exports map, as a consumer does",
    (subpath, file) => {
      const resolved = createRequire(fileURLToPath(packageUrl)).resolve(
        `@vllnt/ui-core/${subpath.slice(2)}`,
      );
      expect(basename(resolved)).toBe(file);
    },
  );

  it("reads the package name and version from the resolved package.json", () => {
    const resolved = createRequire(fileURLToPath(packageUrl)).resolve(
      "@vllnt/ui-core/package.json",
    );
    const resolvedManifest = readRecord(
      JSON.parse(readFileSync(resolved, "utf8")),
      "resolved package.json",
    );
    expect(resolvedManifest.name).toBe("@vllnt/ui-core");
    expect(resolvedManifest.version).toBe(manifest.version);
  });
});
