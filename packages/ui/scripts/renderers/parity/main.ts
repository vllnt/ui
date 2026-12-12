import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { arch, homedir, platform, release } from "node:os";
import { join, resolve } from "node:path";

import { chromium } from "playwright";

import { parityVerdict } from "./evidence.ts";
import { buildWeb, prepareReact } from "./react.ts";
import { runParity } from "./run.ts";
import { serve } from "./serve.ts";
import { gitIn } from "./snapshot.ts";

async function run(directory: string, evidence: string, sha: string, snapshotSha256?: string) {
  process.env.TMPDIR = directory;
  const tests = snapshotSha256 === undefined ? await import("./self-test.ts") : undefined;
  await tests?.testEvidence(directory);
  buildWeb({ reuse: tests !== undefined });
  const { cases, checkCaseManifest } = await import("./cases.ts");
  checkCaseManifest();
  const callerClasses = cases.flatMap(({ input }) => input.className ? [input.className] : []);
  const { dist, packageSha256, cssSha256, fontHashes } = await prepareReact(directory, callerClasses);
  const server = await serve(dist);
  try {
    const browser = await chromium.launch({ channel: "chromium" });
    try {
      const reference = { sha, target: "react", url: server.url, packageSha256 };
      if (tests) {
        await tests.selfTest(browser, reference, dist, evidence);
      } else {
        const results = await runParity(browser, reference, reference, cases, evidence);
        const report = {
          status: parityVerdict(results),
          component: "badge",
          mode: "reference-only",
          sha,
          snapshotSha256,
          dirty: false,
          packages: { react: { sha256: reference.packageSha256, cssSha256 } },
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
            fonts: fontHashes,
          },
          caseCount: cases.length,
          caseIds: cases.map(({ id }) => id),
          environments: results,
        };
        await writeFile(join(directory, "result.json"), JSON.stringify(report, null, 2) + "\n");
      }
    } finally {
      await browser.close();
    }
  } finally {
    await server.close();
  }
}

const [mode, sha, snapshotSha256, runDirectory, evidenceDirectory] = process.argv.slice(2);
if (mode === "verify" && sha && snapshotSha256 && runDirectory && evidenceDirectory) {
  await run(runDirectory, evidenceDirectory, sha, snapshotSha256);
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
