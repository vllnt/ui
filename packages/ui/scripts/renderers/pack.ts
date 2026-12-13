import { execFileSync } from "node:child_process";
import { mkdir, realpath } from "node:fs/promises";
import { join } from "node:path";

import { assertRendererBuildInputs, type RendererBuild } from "./build.ts";
import {
  assertRendererIsolation,
  loadSvelteCompiler,
  readRendererManifest,
  type RendererTarget,
  rendererTargets,
  svelteBundlePlugin,
} from "./isolation.ts";
import { checkRendererCssSize, measureRendererEntry } from "./size.ts";

/** Pack an already-built package and check the extracted artifact. Caller owns scratch. */
export async function packRenderer(
  target: RendererTarget,
  source: string,
  scratch: string,
  packagesDirectory: string,
  builds: readonly [RendererBuild, ...RendererBuild[]],
) {
  await readRendererManifest(source, target);
  const { peer } = rendererTargets[target];
  const peerDirectory = peer
    ? await realpath(join(packagesDirectory, `ui-${target}/node_modules`, peer))
    : undefined;
  for (const build of builds) {
    await assertRendererBuildInputs(build, source, peerDirectory);
  }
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
  const { manifest, runtimeEntries, stylesheets } = await assertRendererIsolation(
    directory,
    target,
    packagesDirectory,
    peerDirectory,
    compiler,
  );
  const css = manifest.exports["./styles.css"];
  if (typeof css !== "string" || !css.endsWith(".css"))
    throw new Error(`${manifest.name} must export standalone CSS.`);
  const sizes = [
    checkRendererCssSize(stylesheets.join("\n"), `${manifest.name} ${css}`),
  ];
  for (const entry of runtimeEntries) {
    sizes.push(
      await measureRendererEntry(
        directory,
        entry,
        `${manifest.name} ${entry}`,
        peer,
        compiler ? [svelteBundlePlugin(compiler)] : [],
      ),
    );
  }
  return sizes;
}
