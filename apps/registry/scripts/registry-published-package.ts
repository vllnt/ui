import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, symlinkSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { UI_PACKAGE } from "./registry-ui-exports";

const registryRoot = fileURLToPath(new URL("../", import.meta.url));
const repoRoot = fileURLToPath(new URL("../../../", import.meta.url));

export async function unpackPublishedPackage(
  directory: string,
  version: string,
) {
  // Use an existing npm tarball when running offline.
  const localTarball = process.env.REGISTRY_UI_TARBALL;
  let archive: Buffer;
  if (localTarball) {
    archive = readFileSync(localTarball);
  } else {
    const url = `https://registry.npmjs.org/@vllnt/ui/-/ui-${version}.tgz`;
    const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
    if (!response.ok) {
      throw new Error(
        `Could not fetch ${UI_PACKAGE}@${version}: HTTP ${response.status}.`,
      );
    }
    archive = Buffer.from(await response.arrayBuffer());
  }
  mkdirSync(directory, { recursive: true });
  execFileSync(
    "tar",
    [
      "-xzf",
      "-",
      "-C",
      directory,
      "--strip-components=1",
      "package/package.json",
      "package/dist",
      "package/styles.css",
      "package/themes",
    ],
    {
      input: archive,
    },
  );
  const manifest = JSON.parse(
    readFileSync(join(directory, "package.json"), "utf8"),
  ) as {
    name: string;
    version: string;
    dependencies?: Record<string, string>;
    peerDependencies?: Record<string, string>;
  };
  if (manifest.name !== UI_PACKAGE || manifest.version !== version) {
    throw new Error(
      `Expected the published tarball for ${UI_PACKAGE}@${version}.`,
    );
  }
  return [
    ...Object.keys(manifest.dependencies ?? {}),
    ...Object.keys(manifest.peerDependencies ?? {}),
  ];
}

export function linkDependencies(directory: string, names: string[]) {
  const packageDirectories = [
    registryRoot,
    join(repoRoot, "packages/ui"),
    repoRoot,
  ];
  for (const name of new Set(names)) {
    if (name === UI_PACKAGE) continue;
    const target = packageDirectories
      .map((root) => join(root, "node_modules", name))
      .find((path) => existsSync(path));
    if (!target) {
      throw new Error(
        `Cannot resolve ${name} for the registry consumer. Run pnpm install --frozen-lockfile.`,
      );
    }
    const destination = join(directory, "node_modules", name);
    mkdirSync(dirname(destination), { recursive: true });
    symlinkSync(target, destination, "junction");
  }
}
