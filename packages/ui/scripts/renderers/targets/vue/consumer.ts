import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFile, cp, mkdir, readFile, readdir, symlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

import { build } from "esbuild";

import { sha256 } from "../../parity/react.ts";
import { browserDefine, packVue, vuePeer } from "./build.ts";

const ui = resolve(import.meta.dirname, "../../../..");
const tsc = join(ui, "node_modules/typescript/bin/tsc");
const strict = ["--noEmit", "--strict", "--target", "es2022"];
const bundlerResolution = ["--module", "esnext", "--moduleResolution", "bundler"];
const nodeResolution = ["--module", "node16", "--moduleResolution", "node16"];

/** Check the installed package as an ESM TypeScript consumer under a bundler's resolution and under Node's, then check that its declarations reject what the contract forbids. */
export async function checkTypeScriptConsumer(consumer: string) {
  await writeFile(join(consumer, "package.json"), JSON.stringify({ private: true, type: "module" }));
  await writeFile(join(consumer, "types.ts"), `
    import { createApp, h } from "vue";
    import { Badge } from "@vllnt/ui-vue/badge";
    import { Button } from "@vllnt/ui-vue/button";
    import { Heading } from "@vllnt/ui-vue/heading";
    const badge = h(Badge, { dot: true, size: "inline", tone: "success" }, () => "Active");
    const link = h(Button, { asChild: true, disabled: true, size: "sm", variant: "link" }, () => h("a", { href: "#" }, "Docs"));
    const title = h(Heading, { level: 3, size: "2" }, () => "Title");
    createApp({ render: () => [badge, link, title] }).mount(document.createElement("div"));
  `);
  for (const resolution of [bundlerResolution, nodeResolution]) {
    execFileSync(process.execPath, [tsc, ...strict, ...resolution, "types.ts"], { cwd: consumer, stdio: "inherit" });
  }
  await writeFile(join(consumer, "types-invalid.ts"), `
    import { h } from "vue";
    import { Button, Heading } from "@vllnt/ui-vue";
    h(Button, { variant: "nope" });
    h(Heading, { level: 7 });
  `);
  const invalid = spawnSync(process.execPath, [tsc, ...strict, ...bundlerResolution, "types-invalid.ts"], { cwd: consumer, encoding: "utf8" });
  assert.notEqual(invalid.status, 0, "The packed declarations accepted a variant and a level the contract forbids.");
  assert.match(invalid.stdout, /types-invalid\.ts\(4,/);
  assert.match(invalid.stdout, /types-invalid\.ts\(5,/);
}

/** Install the packed Vue renderer into a consumer next to Vue, check it as a Node and a TypeScript consumer, and bundle the parity adapter. */
export async function prepareVue(directory: string, referenceAssets: string) {
  await mkdir(directory);
  const { packageDirectory, tarball, sizes } = await packVue(directory);
  const consumer = join(directory, "consumer");
  const modules = join(consumer, "node_modules");
  const installed = join(modules, "@vllnt/ui-vue");
  await mkdir(join(modules, "@vllnt"), { recursive: true });
  await cp(packageDirectory, installed, { recursive: true });
  await symlink(await vuePeer(), join(modules, "vue"), "dir");
  execFileSync(process.execPath, ["--input-type=module", "-e", `
    import assert from "node:assert/strict";
    import * as vue from "@vllnt/ui-vue";
    import { Badge } from "@vllnt/ui-vue/badge";
    import { Button } from "@vllnt/ui-vue/button";
    import { Heading } from "@vllnt/ui-vue/heading";
    assert.equal(globalThis.document, undefined);
    assert.equal(globalThis.window, undefined);
    assert.equal(vue.Badge, Badge);
    assert.equal(vue.Button, Button);
    assert.equal(vue.Heading, Heading);
    assert.deepEqual(Object.keys(vue).sort(), ["Badge", "Button", "Heading"]);
    await assert.rejects(import("react"), { code: "ERR_MODULE_NOT_FOUND" });
  `], { cwd: consumer, stdio: "inherit" });
  await checkTypeScriptConsumer(consumer);
  const dist = join(consumer, "public");
  await mkdir(dist);
  const assets = ["index.html", "fixture.css", "fixture.js",
    ...(await readdir(referenceAssets)).filter((asset) => asset.endsWith(".woff2"))];
  await Promise.all(assets.map((name) => copyFile(join(referenceAssets, name), join(dist, name))));
  await copyFile(join(installed, "dist/styles.css"), join(dist, "styles.css"));
  await copyFile(join(ui, "test/fixtures/renderers/vue/adapter.ts"), join(consumer, "adapter.ts"));
  const { metafile } = await build({
    absWorkingDir: consumer, entryPoints: ["adapter.ts"], outfile: join(dist, "adapter.js"),
    bundle: true, minify: true, format: "esm", platform: "browser", metafile: true,
    define: browserDefine,
  });
  const inputs = Object.keys(metafile.inputs);
  assert.ok(inputs.includes("node_modules/@vllnt/ui-vue/dist/index.js"));
  const own = /^node_modules[\\/]@vllnt[\\/]ui-vue[\\/]dist[\\/]/;
  const framework = /(?:^|[\\/])node_modules[\\/](?:@vue|vue)[\\/]/;
  assert.deepEqual(inputs.filter((path) => path !== "adapter.ts" && !own.test(path) && !framework.test(path)), []);
  return { dist, tarball, packageSha256: sha256(await readFile(tarball)), sizes };
}
