import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { gzipSync } from "node:zlib";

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

async function checkBrowser(page, withSdk) {
  if (withSdk) {
    await page.getByRole("heading", { name: "Vite AI SDK consumer" }).waitFor();
    for (const decision of ["Approve", "Deny"]) {
      await page.getByRole("button", { name: "Start response" }).click();
      await page.getByText("Lookup", { exact: true }).waitFor();
      await page.getByText("Publish record", { exact: true }).waitFor();
      const approval = page.getByRole("group", { name: "Publish approval" });
      await approval.getByText("Approve Publish record?", { exact: true }).waitFor();
      await page.getByRole("button", { name: decision, exact: true }).click();
      const continuation = page.getByRole("button", { name: "Continue response" });
      await continuation.waitFor();
      await approval.getByText("Pending", { exact: true }).waitFor();
      await continuation.click();
      const finalStatus = decision === "Approve" ? "Approved" : "Denied";
      await approval.getByText(finalStatus, { exact: true }).waitFor();
      if (decision === "Approve") {
        await page.getByText("Tool output", { exact: true }).last().click();
        await page.getByText('"Published record"', { exact: true }).waitFor();
      } else {
        await page.getByText("Tool output was denied.", { exact: true }).waitFor();
      }
      await page.reload();
    }
    console.log("Vite AI SDK consumer: real useChat rendered both tools and kept both choices pending until the host acknowledged them.");
    return;
  }

  await page.getByRole("heading", { name: "Vite consumer without Next" }).waitFor();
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
  await page.getByText("SDK-free tool", { exact: true }).waitFor();
  await page.getByRole("textbox", { name: "Search the consumer" }).fill("vite");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.waitForURL("**/?search=vite");
  assert.equal(await page.getByRole("textbox").inputValue(), "vite");
  console.log("Vite consumer: render smoke passed (shell, link, image, search and SDK-free tool).");
}

async function checkBundle(consumer, withSdk) {
  const dist = join(consumer, "dist");
  const inputs = JSON.parse(await readFile(join(dist, "bundle-modules.json"), "utf8"));
  assert.deepEqual(inputs.filter(isWebRenderer), [], "The React bundle must have no non-React web renderer inputs.");
  const sdkInputs = inputs.filter((path) =>
    /\/node_modules\/(?:ai|@ai-sdk\/[^/]+)\//.test(path),
  );
  if (withSdk) {
    assert.ok(sdkInputs.some((path) => path.includes("/@ai-sdk/react/")));
    assert.ok(sdkInputs.some((path) => path.includes("/node_modules/ai/")));
    assert.ok(inputs.some((path) => path.endsWith("/dist/adapters/ai-sdk.js")));
  } else {
    assert.deepEqual(sdkInputs, [], "The ordinary bundle must have zero SDK input modules.");
    assert.ok(inputs.every((path) =>
      !/\/node_modules\/(?:three|@react-three\/fiber|@vllnt\/ui-core)\//.test(path) &&
      !path.endsWith("/dist/adapters/ai-sdk.js"),
    ), "The ordinary bundle must stay clear of the 3D packages and the AI SDK adapter.");
  }
  console.log(`Vite consumer: ${sdkInputs.length} SDK input modules.`);
  const assets = join(dist, "assets");
  for (const file of await readdir(assets)) {
    if (!file.endsWith(".js")) continue;
    const chunk = await readFile(join(assets, file));
    console.log(`Vite consumer: ${file} ${chunk.length} B raw, ${gzipSync(chunk).length} B gzip.`);
  }
}

/** Build and render the published web package, with optional SDK coverage. */
export async function checkViteConsumer(
  tarballPath,
  packedManifest,
  { autoInstallPeers = true, coreTarballPath } = {},
) {
  const withSdk = coreTarballPath !== undefined;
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
    if (withSdk) {
      await cp(join(packageDirectory, "test/fixtures/vite-ai-sdk-consumer"), consumer, {
        recursive: true,
      });
    }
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
    const tools = ["typescript", "@types/node", "@types/react", "@types/react-dom"];
    const sdkPackages = withSdk ? ["ai", "@ai-sdk/react", "zod"] : [];
    for (const name of [...peers, ...tools, ...sdkPackages, "vite"]) {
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
    if (withSdk) {
      manifest.dependencies["@vllnt/ui-core"] = `file:${coreTarballPath}`;
      // The SDK provider declarations import these types without declaring them.
      manifest.devDependencies = { "@types/json-schema": "7.0.15" };
    }
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

    console.log(
      `Vite consumer: install packed web${withSdk ? " and core with SDK" : ""} (auto peers ${autoInstallPeers}).`,
    );
    run(
      "pnpm",
      [
        "install",
        "--ignore-workspace",
        "--ignore-scripts",
        "--prefer-offline",
        ...(autoInstallPeers ? [] : ["--config.auto-install-peers=false"]),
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

    if (!withSdk) {
      run(
        process.execPath,
        ["--experimental-import-meta-resolve", "assert-isolation.mjs", ...webRendererPackages],
        consumer,
      );
    }
    run(process.execPath, ["node_modules/typescript/bin/tsc", "--skipLibCheck", "false"], consumer);
    console.log("Vite consumer: typecheck passed with skipLibCheck disabled.");
    run(process.execPath, ["node_modules/vite/bin/vite.js", "build"], consumer);
    await checkBundle(consumer, withSdk);

    const { chromium } = await import("playwright");
    if (!existsSync(chromium.executablePath())) {
      run(
        "pnpm",
        ["exec", "playwright", "install", "--no-shell", "chromium"],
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
    await checkBrowser(page, withSdk);
    assert.deepEqual(errors, [], "The built consumer must render without browser errors.");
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
