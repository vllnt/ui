import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

/**
 * Atomic Design level folders of `packages/ui/src/components`, lowest first.
 * Mirrors the levels enforced by `scripts/check-atomic-levels.mjs`.
 */
export const COMPONENT_LEVELS = [
  "atoms",
  "molecules",
  "organisms",
  "templates",
] as const;

/** A `@vllnt/ui` component folder. */
export type ComponentDirectory = {
  directory: string;
  name: string;
};

const byName = (a: ComponentDirectory, b: ComponentDirectory): number => {
  if (a.name === b.name) return 0;
  return a.name < b.name ? -1 : 1;
};

const listDirectories = (directory: string): string[] =>
  existsSync(directory)
    ? readdirSync(directory).filter((entry) =>
        statSync(path.join(directory, entry)).isDirectory(),
      )
    : [];

/**
 * Finds a `@vllnt/ui` component folder by name. Components live at
 * `<componentsRoot>/<level>/<name>/`.
 *
 * @param componentsRoot - Absolute path of `packages/ui/src/components`.
 * @param name - Component folder name, e.g. `"button"`.
 * @returns The folder path, or `undefined` when no level holds `name`.
 * @example findComponentDirectory(root, "button") // → `${root}/atoms/button`
 */
export function findComponentDirectory(
  componentsRoot: string,
  name: string,
): string | undefined {
  return COMPONENT_LEVELS.map((level) =>
    path.join(componentsRoot, level, name),
  ).find((directory) => existsSync(directory));
}

/**
 * Lists every `@vllnt/ui` component folder.
 *
 * @param componentsRoot - Absolute path of `packages/ui/src/components`.
 * @returns One entry per component, sorted by name.
 */
export function listComponentDirectories(
  componentsRoot: string,
): ComponentDirectory[] {
  return COMPONENT_LEVELS.flatMap((level) => {
    const levelDirectory = path.join(componentsRoot, level);
    return listDirectories(levelDirectory).map((name) => ({
      directory: path.join(levelDirectory, name),
      name,
    }));
  }).sort(byName);
}

/** Registry items whose source file lives in another component's folder. */
const SHARED_FOLDERS: Readonly<Record<string, string>> = {
  "area-chart": "chart",
  "bar-chart": "chart",
  "line-chart": "chart",
};

/**
 * Finds the main source file of a registry item: `<folder>/<name>.tsx`, where
 * the folder is the item's own, or the shared one for the chart items.
 *
 * @param componentsRoot - Absolute path of `packages/ui/src/components`.
 * @param name - Registry item name, e.g. `"button"` or `"bar-chart"`.
 * @returns The file path, or `undefined` when no such file exists.
 * @example findComponentSourceFile(root, "bar-chart") // → `${root}/organisms/chart/bar-chart.tsx`
 */
export function findComponentSourceFile(
  componentsRoot: string,
  name: string,
): string | undefined {
  const directory = findComponentDirectory(
    componentsRoot,
    SHARED_FOLDERS[name] ?? name,
  );
  const file = directory ? path.join(directory, `${name}.tsx`) : undefined;
  return file && existsSync(file) ? file : undefined;
}
