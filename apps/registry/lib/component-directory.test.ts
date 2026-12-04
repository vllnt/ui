import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  COMPONENT_LEVELS,
  findComponentDirectory,
  findComponentSourceFile,
  listComponentDirectories,
} from "./component-directory";
import { registry } from "./registry";

const componentsRoot = path.join(
  process.cwd(),
  "..",
  "..",
  "packages",
  "ui",
  "src",
  "components",
);

describe("component directory lookup", () => {
  it("finds a component in its atomic level folder", () => {
    expect(findComponentDirectory(componentsRoot, "button")).toBe(
      path.join(componentsRoot, "atoms", "button"),
    );
    expect(findComponentDirectory(componentsRoot, "canvas-shell")).toBe(
      path.join(componentsRoot, "templates", "canvas-shell"),
    );
    expect(findComponentDirectory(componentsRoot, "not-a-component")).toBe(
      undefined,
    );
  });

  it("resolves the source file of every registry item", () => {
    const unresolved = registry.items
      .filter((item) => !findComponentSourceFile(componentsRoot, item.name))
      .map((item) => item.name);

    expect(unresolved).toEqual([]);
    expect(findComponentSourceFile(componentsRoot, "bar-chart")).toBe(
      path.join(componentsRoot, "organisms", "chart", "bar-chart.tsx"),
    );
  });

  it("lists every component once, sorted, inside a level folder", () => {
    const components = listComponentDirectories(componentsRoot);
    const names = components.map((component) => component.name);

    expect(names).toEqual([...names].sort());
    expect(new Set(names).size).toBe(names.length);
    const misplaced = components.filter(
      ({ directory, name }) =>
        !COMPONENT_LEVELS.some(
          (level) => directory === path.join(componentsRoot, level, name),
        ),
    );
    expect(misplaced).toEqual([]);
  });
});
