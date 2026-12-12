import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { copyFile, mkdir, readFile, readdir, rename, symlink, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { build } from "esbuild";
import type { Config } from "tailwindcss";

import { compileStyles } from "../styles.ts";

const ui = resolve(import.meta.dirname, "../../..");
const fixture = join(ui, "test/fixtures/renderers/react");
const fonts = resolve(ui, "../../apps/registry/assets/fonts/jetbrains-mono");

export function sha256(bytes: Buffer) {
  return createHash("sha256").update(bytes).digest("hex");
}

export function buildWeb({ reuse }: { reuse: boolean }) {
  if (!existsSync(resolve(ui, "../ui-core/dist/index.js"))) {
    execFileSync("pnpm", ["-F", "@vllnt/ui-core", "build"], { cwd: ui, stdio: "inherit" });
  }
  execFileSync("pnpm", ["definitions:check"], { cwd: ui, stdio: "inherit" });
  if (!reuse || !existsSync(join(ui, "dist/subpaths/badge.js"))) {
    execFileSync("pnpm", ["build"], { cwd: ui, stdio: "inherit" });
  }
}

/** Reuse exactly the locally installed runtime dependencies, without a consumer install. */
export async function prepareReact(directory: string, callerClasses: string[]) {
  const output = execFileSync("pnpm", ["pack", "--pack-destination", directory], {
    cwd: ui, encoding: "utf8",
  });
  const tarball = output.trim().split("\n").at(-1);
  assert.ok(tarball && tarball.endsWith(".tgz"), "pnpm pack did not produce a tarball.");
  const packedTarball = resolve(ui, tarball);
  execFileSync("tar", ["-xzf", packedTarball, "-C", directory]);
  const nodeModules = join(directory, "node_modules");
  await mkdir(join(nodeModules, "@vllnt"), { recursive: true });
  const packed = join(nodeModules, "@vllnt/ui");
  await rename(join(directory, "package"), packed);
  const resolveConsumer = createRequire(join(directory, "consumer.cjs"));
  for (const name of ["react", "react-dom", "tailwind-merge"]) {
    await symlink(join(ui, "node_modules", name), join(nodeModules, name), "dir");
  }
  assert.throws(() => resolveConsumer.resolve("next"), { code: "MODULE_NOT_FOUND" });
  const { default: preset }: { default: Partial<Config> } = await import(
    pathToFileURL(join(packed, "dist/tailwind-preset.js")).href
  );

  const dist = join(directory, "public");
  await mkdir(dist);
  const fontFiles = (await readdir(fonts)).filter((name) => name.endsWith(".woff2")).sort();
  const fontHashes = Object.fromEntries(await Promise.all(fontFiles.map(async (name) => {
    await copyFile(join(fonts, name), join(dist, name));
    return [name, sha256(await readFile(join(dist, name)))];
  })));

  await copyFile(join(fixture, "index.html"), join(dist, "index.html"));
  await copyFile(join(fixture, "adapter.ts"), join(directory, "adapter.ts"));
  await copyFile(join(import.meta.dirname, "fixture.css"), join(dist, "fixture.css"));
  const packageSources = Array.isArray(preset.content) ? preset.content : preset.content?.files;
  assert.ok(packageSources?.length, "The packed preset must supply its distribution sources.");
  const css = await compileStyles({
    content: [...packageSources, { raw: callerClasses.join(" "), extension: "html" }],
    presets: [preset],
    safelist: ["dark"],
  }, join(packed, "styles.css"));
  await writeFile(join(dist, "styles.css"), css);

  const common = {
    bundle: true,
    minify: true,
    format: "esm" as const,
    define: { "process.env.NODE_ENV": '"production"' },
  };
  const { metafile } = await build({
    ...common,
    absWorkingDir: directory,
    entryPoints: ["adapter.ts"],
    outfile: join(dist, "adapter.js"),
    metafile: true,
  });
  assert.ok(Object.keys(metafile.inputs).some((file) =>
    file.startsWith("node_modules/@vllnt/ui/dist/") && file.endsWith("/badge.js")),
  "The browser bundle must contain the packed Badge.");
  await build({
    ...common,
    entryPoints: [join(import.meta.dirname, "fixture.ts")],
    outfile: join(dist, "fixture.js"),
  });

  return {
    dist,
    packageSha256: sha256(await readFile(packedTarball)),
    cssSha256: sha256(Buffer.from(css)),
    fontHashes,
  };
}
