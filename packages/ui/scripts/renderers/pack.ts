import { execFileSync } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

import {
  assertRendererIsolation,
  loadSvelteCompiler,
  readRendererManifest,
  type RendererTarget,
  rendererTargets,
  svelteBundlePlugin,
} from "./isolation.ts";
import { measurePackedStyles, measureRendererEntry } from "./size.ts";

/** Pack an already-built package and check the extracted artifact. Caller owns scratch. */
export async function packRenderer(
  target: RendererTarget,
  source: string,
  scratch: string,
  packagesDirectory: string,
) {
  await readRendererManifest(source, target);
  await mkdir(scratch);
  const tarball = join(scratch, "renderer.tgz");
  execFileSync("pnpm", ["pack", "--out", tarball], {
    cwd: source,
    stdio: "pipe",
  });
  execFileSync("tar", ["-xzf", tarball, "-C", scratch], { stdio: "pipe" });
  const directory = join(scratch, "package");
  const compiler =
    target === "svelte" ? loadSvelteCompiler(packagesDirectory) : undefined;
  const { manifest, runtimeEntries } = await assertRendererIsolation(
    directory,
    target,
    compiler,
  );
  const css = manifest.exports["./styles.css"];
  if (typeof css !== "string")
    throw new Error(`${manifest.name} must export standalone CSS.`);
  const sizes = [await measurePackedStyles(directory, css, manifest.name)];
  for (const entry of runtimeEntries) {
    sizes.push(
      await measureRendererEntry(
        directory,
        entry,
        `${manifest.name} ${entry}`,
        rendererTargets[target].peer,
        compiler ? [svelteBundlePlugin(compiler)] : [],
      ),
    );
  }
  return sizes;
}
