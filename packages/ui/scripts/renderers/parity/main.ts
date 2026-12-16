import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { arch, homedir, platform, release } from "node:os";
import { join, resolve } from "node:path";

import { type Browser, chromium } from "playwright";

import { parityVerdict } from "./evidence.ts";
import { buildWeb, prepareReact, sha256 } from "./react.ts";
import { runParity } from "./run.ts";
import { serve } from "./serve.ts";
import { gitIn } from "./snapshot.ts";

/** What a renderer target adds to a run: its drift check, its packed consumer, and the browser checks parity cannot see. */
interface RendererRun {
  generate(): Promise<void>;
  prepare(directory: string, referenceAssets: string): Promise<{ dist: string; tarball: string; packageSha256: string; sizes: string[] }>;
  behave(browser: Browser, url: string, directory: string): Promise<void>;
}

const renderers: Readonly<Record<string, RendererRun>> = {
  wc: {
    async generate() {
      await (await import("../targets/wc/generate.ts")).generation(true);
    },
    async prepare(directory, referenceAssets) {
      return (await import("../targets/wc/consumer.ts")).prepareWC(directory, referenceAssets);
    },
    async behave(browser, url, directory) {
      const { checkWCBehavior } = await import("../targets/wc/behavior.ts");
      const { bundleWC } = await import("../targets/wc/build.ts");
      const twin = join(directory, "twin");
      await mkdir(twin);
      await checkWCBehavior(browser, url, (await bundleWC(twin)).dist);
    },
  },
  vue: {
    async generate() {
      await (await import("../targets/vue/generate.ts")).generation(true);
    },
    async prepare(directory, referenceAssets) {
      return (await import("../targets/vue/consumer.ts")).prepareVue(directory, referenceAssets);
    },
    async behave(browser, url) {
      await (await import("../targets/vue/behavior.ts")).checkVueBehavior(browser, url);
    },
  },
  svelte: {
    async generate() {
      await (await import("../targets/svelte/generate.ts")).generation(true);
    },
    async prepare(directory, referenceAssets) {
      return (await import("../targets/svelte/consumer.ts")).prepareSvelte(directory, referenceAssets);
    },
    async behave(browser, url) {
      await (await import("../targets/svelte/behavior.ts")).checkSvelteBehavior(browser, url);
    },
  },
  solid: {
    async generate() {
      await (await import("../targets/solid/generate.ts")).generation(true);
    },
    async prepare(directory, referenceAssets) {
      return (await import("../targets/solid/consumer.ts")).prepareSolid(directory, referenceAssets);
    },
    async behave(browser, url) {
      await (await import("../targets/solid/behavior.ts")).checkSolidBehavior(browser, url);
    },
  },
};

async function run(directory: string, evidence: string, sha: string, snapshotSha256?: string, target = "react") {
  process.env.TMPDIR = directory;
  const tests = snapshotSha256 === undefined ? await import("./self-test.ts") : undefined;
  await tests?.testEvidence(directory);
  const renderer = renderers[target];
  await renderer?.generate();
  buildWeb({ reuse: tests !== undefined });
  const { cases, checkCaseManifest } = await import("./cases.ts");
  checkCaseManifest();
  const callerClasses = cases.flatMap(({ input }) => input.className ? [input.className] : []);
  // Sibling consumers must not resolve packages through each other's node_modules.
  const reactDirectory = join(directory, "react");
  await mkdir(reactDirectory);
  const { dist, packedTarball, packageSha256 } = await prepareReact(reactDirectory, callerClasses);
  const built = await renderer?.prepare(join(directory, target), dist);
  const server = await serve(dist);
  const builtServer = built && await serve(built.dist);
  try {
    const browser = await chromium.launch({ channel: "chromium" });
    try {
      const reference = { sha, target: "react", url: server.url, packageSha256 };
      if (tests) {
        await tests.selfTest(browser, reference, dist, evidence);
      } else {
        const candidate = built && builtServer ? { sha, target, url: builtServer.url, packageSha256: built.packageSha256 } : reference;
        const review = built && process.env.RENDERER_PARITY_REVIEW;
        if (review) await mkdir(review, { recursive: true });
        if (builtServer) await renderer?.behave(browser, builtServer.url, directory);
        const results = await runParity(browser, reference, candidate, cases, evidence, review || undefined);
        let additional;
        if (built && builtServer) {
          const { compareAdditional } = await import("./additional.ts");
          additional = await compareAdditional(browser, reference, candidate, evidence, review || undefined);
          await builtServer.verifyAssets();
          assert.equal(sha256(await readFile(built.tarball)), built.packageSha256, `The ${target} tarball changed during verification.`);
        }
        await server.verifyAssets();
        assert.equal(sha256(await readFile(packedTarball)), packageSha256,
          "[asset-hash] The React tarball changed during verification.");
        const { assetHashes } = server;
        const report = {
          status: parityVerdict(results),
          component: "badge",
          mode: built ? `react-vs-${target}` : "reference-only",
          sha,
          snapshotSha256,
          dirty: false,
          packages: { react: { sha256: packageSha256, cssSha256: assetHashes["styles.css"], assetHashes },
            ...(built && builtServer && { [target]: { sha256: built.packageSha256, assetHashes: builtServer.assetHashes, sizes: built.sizes } }) },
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
    await builtServer?.close();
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
