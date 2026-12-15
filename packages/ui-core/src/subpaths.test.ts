import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import * as intentTarget from "./intent-target";
import * as ring from "./ring";
import * as spatial from "./spatial";

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const manifest: unknown = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
);

const tsupConfig = readFileSync(
  new URL("../tsup.config.ts", import.meta.url),
  "utf8",
);

const exportsOf = (field: "exports" | "publishConfig"): unknown => {
  if (!isRecord(manifest)) return undefined;
  if (field === "exports") return manifest.exports;
  return isRecord(manifest.publishConfig)
    ? manifest.publishConfig.exports
    : undefined;
};

const entry = (
  field: "exports" | "publishConfig",
  subpath: string,
): unknown => {
  const table = exportsOf(field);
  return isRecord(table) ? table[subpath] : undefined;
};

const target = (folder: "dist" | "src", file: string, extension: string) =>
  `./${folder}/${file}.${extension}`;

describe("the spatial entry splits into two small subpaths", () => {
  it("./spatial re-exports the same values, so existing imports keep working", () => {
    expect(spatial.polarAngles).toBe(ring.polarAngles);
    expect(spatial.polarRadius).toBe(ring.polarRadius);
    expect(spatial.MAX_ITEMS_PER_RING).toBe(ring.MAX_ITEMS_PER_RING);
    expect(spatial.normalizeIntentTarget).toBe(
      intentTarget.normalizeIntentTarget,
    );
  });

  it("./ring holds only the ring maths", () => {
    expect(Object.keys(ring).sort()).toEqual([
      "MAX_ITEMS_PER_RING",
      "polarAngles",
      "polarRadius",
    ]);
  });

  it("./intent-target holds only normalizeIntentTarget", () => {
    expect(Object.keys(intentTarget)).toEqual(["normalizeIntentTarget"]);
  });

  it.each(["intent-target", "ring"])(
    "./%s is exported from src in development, from dist when published, and built by tsup",
    (file) => {
      expect(entry("exports", `./${file}`)).toEqual({
        default: target("src", file, "ts"),
        import: target("src", file, "ts"),
        "react-native": target("src", file, "ts"),
        types: target("src", file, "ts"),
      });
      expect(entry("publishConfig", `./${file}`)).toEqual({
        default: target("dist", file, "js"),
        import: target("dist", file, "js"),
        "react-native": target("dist", file, "js"),
        types: target("dist", file, "d.ts"),
      });
      expect(tsupConfig).toContain(`"src/${file}.ts"`);
    },
  );
});
