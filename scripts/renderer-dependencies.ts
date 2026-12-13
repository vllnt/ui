import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const dependencyFields = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
  "peerDependencies",
] as const;

// A workspace range such as "workspace:^" keeps the dependency's own name.
const namedAlias = /^(?:npm:|workspace:(?=.+@))((?:@[^/@]+\/)?[^/@]+)(?:@|$)/;
const pathAlias = /^(?:link:|workspace:(?=\.{1,2}\/|\/))(.+)/;

function dependencyTarget(specifier: string, directory: string): string {
  const path = pathAlias.exec(specifier)?.[1];
  if (path) {
    const manifestPath = resolve(directory, path, "package.json");
    if (existsSync(manifestPath)) {
      const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
        name?: unknown;
      };
      if (typeof manifest.name === "string") return manifest.name;
    }
    return path;
  }
  return namedAlias.exec(specifier)?.[1] ?? specifier;
}

export function findRendererDependencies(
  manifest: Partial<Record<(typeof dependencyFields)[number], unknown>>,
  directory: string,
  isRenderer: (name: string) => boolean,
) {
  return dependencyFields.flatMap((field) => {
    const dependencies = manifest[field];
    if (!dependencies || typeof dependencies !== "object") return [];

    return Object.entries(dependencies as Record<string, unknown>)
      .filter(
        ([name, specifier]) =>
          isRenderer(name) ||
          (typeof specifier === "string" &&
            isRenderer(dependencyTarget(specifier, directory))),
      )
      .map(([name, specifier]) => ({ field, name, specifier }));
  });
}
