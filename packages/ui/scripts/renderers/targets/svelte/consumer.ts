import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFile, cp, mkdir, readFile, readdir, symlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

import { build } from "esbuild";

import { loadSvelteCompiler, svelteBundlePlugin } from "../../isolation.ts";
import { sha256 } from "../../parity/react.ts";
import { packSvelte, sveltePeer } from "./build.ts";

const ui = resolve(import.meta.dirname, "../../../..");
const tsc = join(ui, "node_modules/typescript/bin/tsc");
const compilerOptions = ["--noEmit", "--strict", "--target", "es2022", "--module", "esnext", "--moduleResolution", "bundler"];
const fixtures = join(ui, "test/fixtures/renderers/svelte");
const sources = ["adapter.ts", "Behavior.svelte", "Host.svelte"];

/**
 * Install a packed Svelte renderer into a consumer next to Svelte, check it as a server-rendering and a TypeScript consumer,
 * and bundle the parity adapter. Returns the directory the parity page is served from.
 */
export async function consumeSvelte(consumer: string, packageDirectory: string, referenceAssets: string) {
  const modules = join(consumer, "node_modules");
  const installed = join(modules, "@vllnt/ui-svelte");
  await mkdir(join(modules, "@vllnt"), { recursive: true });
  await cp(packageDirectory, installed, { recursive: true });
  await symlink(await sveltePeer(), join(modules, "svelte"), "dir");
  const compiler = loadSvelteCompiler(resolve(ui, ".."));

  await writeFile(join(consumer, "server.ts"), `
    import assert from "node:assert/strict";
    import { render } from "svelte/server";
    import * as svelte from "@vllnt/ui-svelte";
    import Badge from "@vllnt/ui-svelte/badge";
    assert.equal(globalThis.document, undefined);
    assert.equal(globalThis.window, undefined);
    assert.equal(svelte.Badge, Badge);
    assert.deepEqual(Object.keys(svelte).sort(), ["Badge", "Button", "Heading", "mergeProps"]);
    assert.match(render(Badge, { props: { dot: true, tone: "success" } }).body, /<span[^>]*>(?:<!--[^>]*-->)*<span[^>]* data-badge-dot=""/);
    assert.match(render(svelte.Heading, { props: { level: 3 } }).body, /<h3[ >]/);
  `);
  await build({
    absWorkingDir: consumer,
    entryPoints: ["server.ts"],
    outfile: join(consumer, "server.mjs"),
    bundle: true,
    conditions: ["svelte"],
    format: "esm",
    platform: "node",
    plugins: [svelteBundlePlugin(compiler, "server")],
  });
  execFileSync(process.execPath, ["server.mjs"], { cwd: consumer, stdio: "inherit" });

  await writeFile(join(consumer, "types.ts"), `
    import type { ComponentProps } from "svelte";
    import { Button, Heading, mergeProps } from "@vllnt/ui-svelte";
    import Badge from "@vllnt/ui-svelte/badge";
    export const badge: ComponentProps<typeof Badge> = { dot: true, size: "inline", tone: "success" };
    export const link: ComponentProps<typeof Button> = { asChild: true, disabled: true, size: "sm", variant: "link" };
    export const click: ComponentProps<typeof Button> = { "aria-label": "Save", onclick: (event) => event.currentTarget.blur(), type: "submit" };
    export const title: ComponentProps<typeof Heading> = { level: 3, size: "2" };
    export const merged = mergeProps({ class: "a" }, { href: "#" });
  `);
  execFileSync(process.execPath, [tsc, ...compilerOptions, "types.ts"], { cwd: consumer, stdio: "inherit" });
  await writeFile(join(consumer, "types-invalid.ts"), `
    import type { ComponentProps } from "svelte";
    import { Button, Heading } from "@vllnt/ui-svelte";
    export const variant: ComponentProps<typeof Button> = { variant: "nope" };
    export const level: ComponentProps<typeof Heading> = { level: 7 };
  `);
  const invalid = spawnSync(process.execPath, [tsc, ...compilerOptions, "types-invalid.ts"], { cwd: consumer, encoding: "utf8" });
  assert.notEqual(invalid.status, 0, "The packed declarations accepted a variant and a level the contract forbids.");
  assert.match(invalid.stdout, /types-invalid\.ts\(4,/);
  assert.match(invalid.stdout, /types-invalid\.ts\(5,/);

  const dist = join(consumer, "public");
  await mkdir(dist);
  const assets = ["index.html", "fixture.css", "fixture.js",
    ...(await readdir(referenceAssets)).filter((asset) => asset.endsWith(".woff2"))];
  await Promise.all(assets.map((name) => copyFile(join(referenceAssets, name), join(dist, name))));
  await copyFile(join(installed, "dist/styles.css"), join(dist, "styles.css"));
  await Promise.all(sources.map((name) => copyFile(join(fixtures, name), join(consumer, name))));
  const { metafile } = await build({
    absWorkingDir: consumer, entryPoints: ["adapter.ts"], outfile: join(dist, "adapter.js"),
    bundle: true, minify: true, format: "esm", platform: "browser", metafile: true, conditions: ["svelte"],
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [svelteBundlePlugin(compiler)],
  });
  const inputs = Object.keys(metafile.inputs);
  assert.ok(inputs.includes("node_modules/@vllnt/ui-svelte/dist/index.js"));
  const own = /^node_modules[\\/]@vllnt[\\/]ui-svelte[\\/]dist[\\/]/;
  const framework = /(?:^|[\\/])node_modules[\\/](?:svelte|esm-env|clsx)[\\/]/;
  assert.deepEqual(inputs.filter((path) => !sources.includes(path) && !own.test(path) && !framework.test(path)), []);
  return dist;
}

export async function prepareSvelte(directory: string, referenceAssets: string) {
  await mkdir(directory);
  const { packageDirectory, tarball, sizes } = await packSvelte(directory);
  const dist = await consumeSvelte(join(directory, "consumer"), packageDirectory, referenceAssets);
  return { dist, tarball, packageSha256: sha256(await readFile(tarball)), sizes };
}
