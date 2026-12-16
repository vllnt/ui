import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cp, copyFile, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join, resolve, sep } from "node:path";

import { build } from "esbuild";

import { sha256 } from "../../parity/react.ts";
import { packWC } from "./build.ts";

const ui = resolve(import.meta.dirname, "../../../..");

export async function prepareWC(directory: string, referenceAssets: string) {
  await mkdir(directory);
  const { packageDirectory, tarball, sizes } = await packWC(directory);
  const consumer = join(directory, "consumer");
  const modules = join(consumer, "node_modules/@vllnt");
  const installed = join(modules, "ui-wc");
  await mkdir(modules, { recursive: true });
  await cp(packageDirectory, installed, { recursive: true });
  execFileSync(process.execPath, ["--input-type=module", "-e", `
    import assert from "node:assert/strict";
    import * as wc from "@vllnt/ui-wc";
    import { defineBadge } from "@vllnt/ui-wc/badge";
    assert.equal(globalThis.customElements, undefined);
    assert.equal(wc.defineBadge, defineBadge);
    assert.deepEqual(Object.keys(wc).sort(), ["defineBadge", "defineButton", "defineHeading"]);
    await assert.rejects(import("react"), { code: "ERR_MODULE_NOT_FOUND" });
  `], { cwd: consumer, stdio: "inherit" });
  await writeFile(join(consumer, "types.ts"), `
    import { defineButton, defineHeading } from "@vllnt/ui-wc";
    import { defineBadge, type BadgeElement } from "@vllnt/ui-wc/badge";
    defineBadge();
    defineButton();
    defineHeading();
    const badge: BadgeElement = document.createElement("vllnt-badge");
    badge.dot = true;
    document.createElement("vllnt-button").disabled = true;
    document.createElement("vllnt-heading").level = 3;
  `);
  execFileSync(process.execPath, [join(ui, "node_modules/typescript/bin/tsc"),
    "--noEmit", "--strict", "--target", "es2022", "--module", "esnext", "--moduleResolution", "bundler",
    "types.ts",
  ], { cwd: consumer, stdio: "inherit" });
  const dist = join(consumer, "public");
  await mkdir(dist);
  const assets = ["index.html", "fixture.css", "fixture.js",
    ...(await readdir(referenceAssets)).filter((asset) => asset.endsWith(".woff2"))];
  await Promise.all(assets.map((name) => copyFile(join(referenceAssets, name), join(dist, name))));
  await copyFile(join(installed, "dist/styles.css"), join(dist, "styles.css"));
  await copyFile(join(ui, "test/fixtures/renderers/wc/adapter.ts"), join(consumer, "adapter.ts"));
  const { metafile } = await build({
    absWorkingDir: consumer, entryPoints: ["adapter.ts"], outfile: join(dist, "adapter.js"),
    bundle: true, minify: true, format: "esm", metafile: true,
  });
  const inputs = Object.keys(metafile.inputs);
  assert.ok(inputs.includes("node_modules/@vllnt/ui-wc/dist/index.js"));
  assert.ok(inputs.every((path) => path === "adapter.ts" || path.startsWith(`node_modules/@vllnt/ui-wc/dist${sep}`)));
  return { dist, tarball, packageSha256: sha256(await readFile(tarball)), sizes };
}
