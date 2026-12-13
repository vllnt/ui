import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

import { isWebRenderer, webRendererPackages } from "./renderers/module-edges.mjs";

const packageDirectory = resolve(import.meta.dirname, "..");

function run(command, args, cwd) {
  const env = { ...process.env };
  delete env.NODE_PATH;
  env.NODE_OPTIONS = "--max-old-space-size=2048";
  env.PLAYWRIGHT_SKIP_BROWSER_GC = "1";
  const result = spawnSync(command, args, {
    cwd,
    env,
    encoding: "utf8",
    stdio: "inherit",
    timeout: 180_000,
  });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, `${command} failed (exit ${result.status}).`);
}

/** Build and render the real tarball outside the workspace, without Next or non-React web renderers. */
export async function checkViteConsumer(tarballPath, packedManifest) {
  const started = performance.now();
  const cacheDirectory = join(homedir(), ".cache", "ui");
  await mkdir(cacheDirectory, { recursive: true });
  const consumer = await mkdtemp(join(cacheDirectory, "vite-consumer-"));
  let server;
  let browserContext;

  try {
    await cp(join(packageDirectory, "test/fixtures/vite-consumer"), consumer, {
      recursive: true,
    });
    const manifestPath = join(consumer, "package.json");
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    const workspaceManifest = JSON.parse(
      await readFile(resolve(packageDirectory, "../../package.json"), "utf8"),
    );
    manifest.packageManager = workspaceManifest.packageManager;
    const peers = Object.keys(packedManifest.peerDependencies).filter(
      (name) => !packedManifest.peerDependenciesMeta?.[name]?.optional,
    );
    manifest.dependencies = { "@vllnt/ui": `file:${tarballPath}` };
    for (const name of [...peers, "vite"]) {
      const owner =
        name === "vite" ? resolve(packageDirectory, "../..") : packageDirectory;
      const installed = JSON.parse(
        await readFile(
          join(owner, "node_modules", name, "package.json"),
          "utf8",
        ),
      );
      manifest.dependencies[name] = installed.version;
    }
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

    console.log(
      "Vite consumer: install the packed tarball and real peers outside the workspace.",
    );
    run(
      "pnpm",
      [
        "install",
        "--ignore-workspace",
        "--ignore-scripts",
        "--prefer-offline",
        "--config.auto-install-peers=false",
      ],
      consumer,
    );

    const lockfile = await readFile(join(consumer, "pnpm-lock.yaml"), "utf8");
    const store = await readdir(join(consumer, "node_modules/.pnpm"));
    const lockedPackages = [...lockfile.matchAll(/^  ['"]?(@?[^@'"\s]+)@/gm)]
      .map(([, name]) => name);
    const installedPackages = store.map((name) =>
      name.replace(/^(@[^+]+)\+/, "$1/").match(/^(@?[^@]+)@/)?.[1] ?? name,
    );
    assert.deepEqual(
      [...new Set([...lockedPackages, ...installedPackages].filter(isWebRenderer))],
      [],
      "Vite consumer must have no non-React web renderers in its lockfile or installed tree.",
    );

    await writeFile(
      join(consumer, "assert-isolation.mjs"),
      `import assert from "node:assert/strict";
import { realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { sep } from "node:path";
import { fileURLToPath } from "node:url";

const entry = realpathSync(fileURLToPath(import.meta.resolve("@vllnt/ui")));
assert.ok(entry.startsWith(process.cwd() + sep), "Packed UI must live inside the isolated consumer.");
for (const resolver of [createRequire(import.meta.url), createRequire(entry)]) {
  for (const specifier of ${JSON.stringify(["next", "next/link", "next/image", "next/navigation", ...webRendererPackages])}) {
    assert.throws(() => resolver.resolve(specifier), { code: "MODULE_NOT_FOUND" }, specifier + " must not resolve.");
  }
}
console.log("Vite consumer: no Next or non-React web renderers resolve from the app or packed package.");
`,
    );
    run(process.execPath, ["assert-isolation.mjs"], consumer);

    console.log(
      `Vite consumer: isolated vite build (Vite ${manifest.dependencies.vite}).`,
    );
    run("pnpm", ["--ignore-workspace", "run", "build"], consumer);
    console.log("Vite consumer: isolated vite build passed.");

    const { chromium } = await import("playwright");
    if (!existsSync(chromium.executablePath())) {
      run(
        "./node_modules/.bin/playwright",
        ["install", "--no-shell", "chromium"],
        packageDirectory,
      );
    }
    const { preview } = await import("vite");
    server = await preview({
      root: consumer,
      configFile: false,
      preview: { host: "localhost", port: 0, open: false },
    });
    browserContext = await chromium.launchPersistentContext(
      join(consumer, "browser-profile"),
      {
        artifactsDir: join(consumer, "browser-artifacts"),
        channel: "chromium",
      },
    );
    const page = await browserContext.newPage();
    const errors = [];
    page.on("pageerror", (error) => {
      errors.push(error.message);
      console.error(`Vite consumer: browser error: ${error.message}`);
    });
    await page.goto(server.resolvedUrls.local[0]);
    await page
      .getByRole("heading", { name: "Vite consumer without Next" })
      .waitFor();
    assert.equal(await page.getByRole("main").getAttribute("id"), "main");
    assert.equal(await page.locator("header").textContent(), "Consumer header");
    assert.equal(await page.locator("footer").textContent(), "Consumer footer");
    const link = page.getByRole("link", { name: "Plain package link" });
    assert.equal(await link.getAttribute("href"), "#destination");
    await link.click();
    await page.waitForURL("**/#destination");
    const image = page.getByRole("img", { name: "Consumer portrait" });
    await image.waitFor();
    await page.waitForFunction(() => {
      const image = document.querySelector("img");
      return image?.complete && image.naturalWidth > 0;
    });
    await page
      .getByRole("textbox", { name: "Search the consumer" })
      .fill("vite");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await page.waitForURL("**/?search=vite");
    assert.equal(await page.getByRole("textbox").inputValue(), "vite");
    assert.deepEqual(
      errors,
      [],
      "The built consumer must render without browser errors.",
    );
    console.log(
      "Vite consumer: render smoke passed (shell, plain link, loaded image, search navigation).",
    );
  } finally {
    try {
      await browserContext?.close();
    } finally {
      try {
        if (server) {
          await new Promise((resolve, reject) => {
            server.httpServer.close((error) =>
              error ? reject(error) : resolve(),
            );
          });
        }
      } finally {
        await rm(consumer, { recursive: true, force: true });
        console.log(
          `Vite consumer: server closed and isolated output removed; ${(performance.now() - started).toFixed(0)}ms total.`,
        );
      }
    }
  }
}
