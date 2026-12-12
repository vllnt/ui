import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { arch, homedir, platform, release } from "node:os";
import { join, resolve } from "node:path";

import { chromium } from "playwright";

import { buildWeb, prepareReact } from "./react.ts";
import { runParity } from "./run.ts";
import { serve } from "./serve.ts";

async function run() {
  const mode = process.argv[2];
  if (mode !== "verify" && mode !== "test") throw new Error("Expected verify or test.");
  const cache = join(homedir(), ".cache", "ui");
  await mkdir(cache, { recursive: true });
  const directory = await mkdtemp(join(cache, "renderer-parity-"));
  process.env.TMPDIR = directory;
  const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf8" }).trim();
  const sha = git("rev-parse", "HEAD");
  const dirty = git("status", "--porcelain") !== "";
  const output = process.env.RENDERER_PARITY_EVIDENCE;
  let evidence = directory;
  try {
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
        if (mode === "test") {
          const { selfTest } = await import("./self-test.ts");
          await selfTest(browser, reference, dist, evidence);
        } else {
          const results = await runParity(browser, reference, reference, cases, evidence);
          if (git("rev-parse", "HEAD") !== sha || (!dirty && git("status", "--porcelain"))) {
            throw new Error("The checkout changed during verification.");
          }
          const report = {
            status: "passed",
            component: "badge",
            mode: "reference-only",
            sha,
            dirty,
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
