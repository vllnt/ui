import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFile, cp, mkdir, readFile, readdir, symlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

import { build } from "esbuild";

import { sha256 } from "../../parity/react.ts";
import { packSolid, solidJsxPlugin, solidPeer } from "./build.ts";

const ui = resolve(import.meta.dirname, "../../../..");
const tsc = join(ui, "node_modules/typescript/bin/tsc");
const compilerOptions = ["--noEmit", "--strict", "--target", "es2022", "--module", "esnext", "--moduleResolution", "bundler"];
const fixtures = join(ui, "test/fixtures/renderers/solid");
const sources = ["adapter.ts", "Behavior.tsx", "Host.tsx"];

/**
 * Install a packed Solid renderer into a consumer next to Solid, check it as a server-side and a TypeScript consumer,
 * and bundle the parity adapter. Returns the directory the parity page is served from.
 */
export async function consumeSolid(consumer: string, packageDirectory: string, referenceAssets: string) {
  const modules = join(consumer, "node_modules");
  const installed = join(modules, "@vllnt/ui-solid");
  await mkdir(join(modules, "@vllnt"), { recursive: true });
  await cp(packageDirectory, installed, { recursive: true });
  await symlink(await solidPeer(), join(modules, "solid-js"), "dir");

  await writeFile(join(consumer, "server.mjs"), `
    import assert from "node:assert/strict";
    import { createComponent } from "solid-js";
    import { renderToString } from "solid-js/web";
    import * as solid from "@vllnt/ui-solid";
    import { Badge } from "@vllnt/ui-solid/badge";
    assert.equal(globalThis.document, undefined);
    assert.equal(globalThis.window, undefined);
    assert.equal(solid.Badge, Badge);
    assert.deepEqual(Object.keys(solid).sort(), ["Badge", "Button", "Heading"]);
    await assert.rejects(import("react"), { code: "ERR_MODULE_NOT_FOUND" });
    assert.match(renderToString(() => createComponent(Badge, { dot: true, tone: "success", children: "Live" })), /<span[^>]*><span[^>]* data-badge-dot=""[^>]*><\\/span>Live<\\/span>/);
    assert.match(renderToString(() => createComponent(solid.Heading, { level: 3, children: "Title" })), /<h3[ >]/);
  `);
  execFileSync(process.execPath, ["server.mjs"], { cwd: consumer, stdio: "inherit" });

  await writeFile(join(consumer, "types.ts"), `
    import type { ComponentProps } from "solid-js";
    import { Badge, Button, Heading } from "@vllnt/ui-solid";
    export const badge: ComponentProps<typeof Badge> = { dot: true, size: "inline", tone: "success", ref: (element) => void element.id };
    export const link: ComponentProps<typeof Button> = { asChild: true, disabled: true, size: "sm", variant: "link" };
    export const click: ComponentProps<typeof Button> = { "aria-label": "Save", onClick: (event) => event.currentTarget.blur(), type: "submit" };
    export const title: ComponentProps<typeof Heading> = { level: 3, size: "2" };
  `);
  execFileSync(process.execPath, [tsc, ...compilerOptions, "types.ts"], { cwd: consumer, stdio: "inherit" });
  await writeFile(join(consumer, "types-invalid.ts"), `
    import type { ComponentProps } from "solid-js";
    import { Button, Heading } from "@vllnt/ui-solid";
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
    bundle: true, minify: true, format: "esm", platform: "browser", metafile: true, conditions: ["browser"],
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [solidJsxPlugin()],
  });
  const inputs = Object.keys(metafile.inputs);
  assert.ok(inputs.includes("node_modules/@vllnt/ui-solid/dist/index.js"));
  const own = /^node_modules[\\/]@vllnt[\\/]ui-solid[\\/]dist[\\/]/;
  const framework = /(?:^|[\\/])node_modules[\\/]solid-js[\\/]/;
  assert.deepEqual(inputs.filter((path) => !sources.includes(path) && !own.test(path) && !framework.test(path)), []);
  const solid = inputs.filter((path) => framework.test(path));
  assert.ok(solid.length > 0 && solid.every((path) => /[\\/]dist[\\/](?:solid|web)\.js$/.test(path)),
    `Solid must resolve to its browser build, got ${solid.join(", ")}`);
  return dist;
}

export async function prepareSolid(directory: string, referenceAssets: string) {
  await mkdir(directory);
  const { packageDirectory, tarball, sizes } = await packSolid(directory);
  const dist = await consumeSolid(join(directory, "consumer"), packageDirectory, referenceAssets);
  return { dist, tarball, packageSha256: sha256(await readFile(tarball)), sizes };
}
