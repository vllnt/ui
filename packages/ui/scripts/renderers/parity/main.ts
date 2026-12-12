import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { arch, homedir, platform, release } from "node:os";
import { join, resolve } from "node:path";

import { chromium } from "playwright";

import { parityVerdict, verifyRevision } from "./evidence.ts";
import { buildWeb, prepareReact } from "./react.ts";
import { runParity } from "./run.ts";
import { serve } from "./serve.ts";

async function run() {
  const mode = process.argv[2];
  if (mode !== "verify" && mode !== "test") throw new Error("Expected verify or test.");
  const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf8" }).trim();
  const sha = mode === "verify" ? verifyRevision(git) : git("rev-parse", "HEAD");
  const cache = join(homedir(), ".cache", "ui");
  await mkdir(cache, { recursive: true });
  const directory = await mkdtemp(join(cache, "renderer-parity-"));
  process.env.TMPDIR = directory;
  const output = process.env.RENDERER_PARITY_EVIDENCE;
  let evidence = directory;
  try {
    const tests = mode === "test" ? await import("./self-test.ts") : undefined;
    await tests?.testEvidence();
    if (output) {
      await mkdir(output, { recursive: true });
      evidence = await mkdtemp(join(resolve(output), `${sha}-${mode}-`));
      console.log(`Parity evidence directory: ${evidence}`);
    }
    buildWeb({ reuse: mode === "test" });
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
          const json = JSON.stringify(report, null, 2) + "\n";
          verifyRevision(git, sha);
          if (output) await writeFile(join(evidence, "result.json"), json);
          console.log(`Renderer parity result ${JSON.stringify(report)}`);
        }
      } finally {
        await browser.close();
      }
    } finally {
      await server.close();
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

await run();
