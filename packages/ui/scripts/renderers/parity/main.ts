import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { arch, homedir, platform, release } from "node:os";
import { join, resolve } from "node:path";

import { chromium } from "playwright";

import { parityVerdict } from "./evidence.ts";
import { buildWeb, prepareReact, sha256 } from "./react.ts";
import { runParity } from "./run.ts";
import { serve } from "./serve.ts";
import { gitIn } from "./snapshot.ts";

async function run(directory: string, evidence: string, sha: string, snapshotSha256?: string, target = "react") {
  process.env.TMPDIR = directory;
  const tests = snapshotSha256 === undefined ? await import("./self-test.ts") : undefined;
  await tests?.testEvidence(directory);
  let wc;
  if (target === "wc") {
    const { generation } = await import("../targets/wc/generate.ts");
    await generation(true);
  }
  buildWeb({ reuse: tests !== undefined });
  const { cases, checkCaseManifest } = await import("./cases.ts");
  checkCaseManifest();
  const callerClasses = cases.flatMap(({ input }) => input.className ? [input.className] : []);
  // Sibling consumers must not resolve packages through each other's node_modules.
  const reactDirectory = join(directory, "react");
  await mkdir(reactDirectory);
  const { dist, packedTarball, packageSha256 } = await prepareReact(reactDirectory, callerClasses);
  if (target === "wc") {
    const { prepareWC } = await import("../targets/wc/consumer.ts");
    wc = await prepareWC(join(directory, "wc"), dist);
  }
  const server = await serve(dist);
  const wcServer = wc && await serve(wc.dist);
  try {
    const browser = await chromium.launch({ channel: "chromium" });
    try {
      const reference = { sha, target: "react", url: server.url, packageSha256 };
      if (tests) {
        await tests.selfTest(browser, reference, dist, evidence);
      } else {
        const candidate = wc && wcServer ? { sha, target, url: wcServer.url, packageSha256: wc.packageSha256 } : reference;
        const review = wc && process.env.RENDERER_PARITY_REVIEW;
        if (review) await mkdir(review, { recursive: true });
        if (wcServer) {
          const { checkWCBehavior } = await import("../targets/wc/behavior.ts");
          const { bundleWC } = await import("../targets/wc/build.ts");
          const twin = join(directory, "twin");
          await mkdir(twin);
          await checkWCBehavior(browser, wcServer.url, (await bundleWC(twin)).dist);
        }
        const results = await runParity(browser, reference, candidate, cases, evidence, review || undefined);
        let additional;
        if (wc && wcServer) {
          const { compareAdditional } = await import("./additional.ts");
          additional = await compareAdditional(browser, reference, candidate, evidence, review || undefined);
          await wcServer.verifyAssets();
          assert.equal(sha256(await readFile(wc.tarball)), wc.packageSha256, "The WC tarball changed during verification.");
        }
        await server.verifyAssets();
        assert.equal(sha256(await readFile(packedTarball)), packageSha256,
          "[asset-hash] The React tarball changed during verification.");
        const { assetHashes } = server;
        const report = {
          status: parityVerdict(results),
          component: "badge",
          mode: wc ? "react-vs-wc" : "reference-only",
          sha,
          snapshotSha256,
          dirty: false,
          packages: { react: { sha256: packageSha256, cssSha256: assetHashes["styles.css"], assetHashes },
            ...(wc && wcServer && { wc: { sha256: wc.packageSha256, assetHashes: wcServer.assetHashes, sizes: wc.sizes } }) },
          environment: {
            browser: "Chromium",
            browserVersion: browser.version(),
            os: platform(),
            kernel: release(),
            arch: arch(),
            node: process.version,
            locale: "en-US",
            timezone: "UTC",
            reducedMotion: "reduce",
            fonts: Object.fromEntries(Object.entries(assetHashes).filter(([name]) => name.endsWith(".woff2"))),
          },
          caseCount: cases.length,
          caseIds: cases.map(({ id }) => id),
          environments: results,
          ...(additional && { additional }),
        };
        await writeFile(join(directory, "result.json"), JSON.stringify(report, null, 2) + "\n");
      }
    } finally {
      await browser.close();
    }
  } finally {
    await server.close();
    await wcServer?.close();
  }
}

const [mode, sha, snapshotSha256, runDirectory, evidenceDirectory, target] = process.argv.slice(2);
if (mode === "verify" && sha && snapshotSha256 && runDirectory && evidenceDirectory) {
  await run(runDirectory, evidenceDirectory, sha, snapshotSha256, target);
} else if (mode === "test") {
  const checkoutSha = gitIn(process.cwd())("rev-parse", "HEAD");
  const cache = join(homedir(), ".cache", "ui");
  await mkdir(cache, { recursive: true });
  const directory = await mkdtemp(join(cache, "renderer-parity-"));
  const output = process.env.RENDERER_PARITY_EVIDENCE;
  try {
    let evidence = directory;
    if (output) {
      await mkdir(output, { recursive: true });
      evidence = await mkdtemp(join(resolve(output), `${checkoutSha}-test-`));
      console.log(`Parity evidence directory: ${evidence}`);
    }
    await run(directory, evidence, checkoutSha);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
} else {
  throw new Error("Expected test or an archived verification run.");
}
