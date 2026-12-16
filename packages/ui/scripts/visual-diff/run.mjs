/**
 * Visual diff: screenshots every story of two Storybook builds on this
 * machine and lists each shot whose pixels changed. The base build (usually
 * `main`) is captured first as the reference, then the head build is
 * compared with it pixel by pixel (`stories.spec.ts`). Both captures run on
 * the same machine and browser, so no baseline images are committed. Each
 * changed shot's base is then captured a second time: when the two base
 * captures differ, the story is unstable, not changed.
 *
 * Compare two builds (one shard):
 *   node scripts/visual-diff/run.mjs --base <storybook-static> --head <storybook-static>
 *     [--out .visual-diff] [--workers 2] [--shard 1/4] [--deep <dir,dir|all>]
 * Writes <out>/summary.md, <out>/summary.json, <out>/sheet (the base, head and
 * diff image of every changed or unstable shot) and a Playwright HTML report
 * in <out>/html.
 *
 * Merge the shards' outputs into one summary and a contact sheet (CI):
 *   node scripts/visual-diff/run.mjs --merge --out <dir> [--shards 8]
 *     [--matrix-result success] <shard out> [<shard out> ...]
 * Writes <dir>/summary.json and, when a shot changed, <dir>/contact-sheet.
 *
 * Report a merged summary: job summary, PR comment body, annotations (CI):
 *   node scripts/visual-diff/run.mjs --report <dir> [--approved]
 *     [--sheet-url <url>] [--run-url <url>]
 * Writes <dir>/summary.md, <dir>/comment.md and, on GitHub Actions, the
 * `comment` and `comment-mode` step outputs.
 *
 * Exit code (compare and report): 0 when no shot changed (or the change is
 * approved), 1 when a shot changed or disappeared, 2 on a usage or capture
 * error or a shard that failed, 3 when a shot failed to render, 4 when a
 * changed shot's base is unstable, 5 when a shard was cancelled. A person can
 * accept exit 1 (CI's approval label); no other code can be accepted.
 */

import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
  appendFileSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { basename, dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";

import {
  annotations,
  commentMode,
  compare,
  contactSheetHtml,
  imageName,
  markUnstable,
  mergeSummaries,
  plain,
  shardStates,
  shots,
  toMarkdown,
  verdict,
} from "./report.mjs";

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    approved: { type: "boolean" },
    base: { type: "string" },
    deep: { default: "", type: "string" },
    head: { type: "string" },
    "matrix-result": { default: "success", type: "string" },
    merge: { type: "boolean" },
    out: { default: ".visual-diff", type: "string" },
    report: { type: "string" },
    "run-url": { type: "string" },
    shard: { default: "1/1", type: "string" },
    shards: { type: "string" },
    "sheet-url": { type: "string" },
    workers: { default: "2", type: "string" },
  },
});

const fail = (message) => {
  console.error(message);
  process.exit(2);
};

const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
const writeJson = (file, value) =>
  writeFileSync(file, `${JSON.stringify(value, undefined, 2)}\n`);

/** Asks the OS for a free port, so parallel runs never share a server. */
const freePort = () =>
  new Promise((resolvePort, reject) => {
    const server = createServer();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolvePort(port));
    });
  });

/**
 * Runs one capture pass and returns its Playwright JSON report. A pass that
 * could not run (server, config or spec error) stops the diff: an empty
 * report must never read as "no change". `titles` limits the pass to those
 * shots.
 */
async function capture(out, storybook, name, { retries, titles, update }) {
  const report = join(out, `${name}.json`);
  const cli = join(
    dirname(createRequire(import.meta.url).resolve("playwright/package.json")),
    "cli.js",
  );
  const config = join(import.meta.dirname, "playwright.config.ts");
  let titlesFile = "";
  if (titles) {
    titlesFile = join(out, `${name}-titles.json`);
    writeJson(titlesFile, titles);
  }
  const result = spawnSync(
    process.execPath,
    [cli, "test", "-c", config, `--update-snapshots=${update}`, `--retries=${retries}`],
    {
      env: {
        ...process.env,
        VISUAL_DIFF_DEEP: values.deep,
        VISUAL_DIFF_HTML: join(out, name === "head" ? "html" : `${name}-html`),
        VISUAL_DIFF_OUTPUT: join(out, `${name}-results`),
        VISUAL_DIFF_PORT: String(await freePort()),
        VISUAL_DIFF_REPORT: report,
        VISUAL_DIFF_SHARD: values.shard,
        VISUAL_DIFF_SKIP_INDEX: resolve(values.head, "index.json"),
        VISUAL_DIFF_SNAPSHOTS: join(out, "snapshots"),
        VISUAL_DIFF_STORYBOOK: resolve(storybook),
        VISUAL_DIFF_TITLES: titlesFile,
        VISUAL_DIFF_WORKERS: values.workers,
      },
      stdio: "inherit",
    },
  );
  if (!existsSync(report)) {
    fail(`The ${name} capture wrote no report (exit ${result.status}).`);
  }
  const parsed = readJson(report);
  const errors = parsed.errors ?? [];
  if (errors.length > 0) {
    fail(`The ${name} capture failed: ${plain(errors[0].message ?? "")}`);
  }
  return parsed;
}

/**
 * Copies each row's images from `from` into `<to>/<prefix>` and points the
 * row at the copies, relative to `to`.
 */
function copyImages(rows, from, to, prefix) {
  mkdirSync(join(to, prefix), { recursive: true });
  return rows.map((row) => {
    const images = {};
    for (const [kind, path] of Object.entries(row.images ?? {})) {
      const source = resolve(from, path);
      if (!existsSync(source)) continue;
      const name = join(prefix, imageName(row.title, kind));
      copyFileSync(source, join(to, name));
      images[kind] = name;
    }
    return { ...row, images };
  });
}

/** Writes the summaries, the comment and its mode, and exits with the verdict. */
function report(summary, out) {
  const approved = Boolean(values.approved);
  const options = {
    approved,
    runUrl: values["run-url"],
    sheetUrl: values["sheet-url"],
  };
  const markdown = toMarkdown(summary, { ...options, full: true });
  const comment = toMarkdown(summary, { ...options, full: false });
  writeFileSync(join(out, "summary.md"), markdown);
  writeFileSync(join(out, "comment.md"), comment);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
  }
  if (process.env.GITHUB_OUTPUT) {
    const delimiter = `EOF_${randomUUID()}`;
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      `comment-mode=${commentMode(summary, { approved })}\ncomment<<${delimiter}\n${comment}\n${delimiter}\n`,
    );
  }
  console.log(`\n${markdown}`);
  for (const line of annotations(summary, { approved })) console.log(line);
  process.exit(verdict(summary, { approved }).exit);
}

if (values.merge) {
  if (positionals.length === 0) {
    fail("Usage: run.mjs --merge --out <dir> [--shards 8] <shard out> [<shard out> ...]");
  }
  const out = resolve(values.out);
  const sheet = join(out, "contact-sheet");
  mkdirSync(out, { recursive: true });
  const reported = new Map();
  const parts = [];
  for (const directory of positionals) {
    const status = existsSync(join(directory, "shard.json"))
      ? readJson(join(directory, "shard.json"))
      : { shard: Number(/(\d+)$/.exec(basename(directory))?.[1]), status: "success" };
    const file = join(directory, "summary.json");
    const hasSummary = existsSync(file);
    reported.set(Number(status.shard), { hasSummary, status: status.status });
    if (!hasSummary) continue;
    const part = readJson(file);
    part.changed = copyImages(part.changed ?? [], directory, sheet, "img");
    part.unstable = copyImages(part.unstable ?? [], directory, sheet, "img");
    parts.push(part);
  }
  const merged = mergeSummaries(parts);
  merged.shards = shardStates(
    Number(values.shards ?? positionals.length),
    reported,
    values["matrix-result"],
  );
  writeJson(join(out, "summary.json"), merged);
  if (merged.changed.length + merged.unstable.length > 0) {
    writeFileSync(join(sheet, "index.html"), contactSheetHtml(merged));
  }
  console.log(`Merged ${parts.length} shard summaries into ${out}.`);
  process.exit(0);
}

if (values.report) {
  const file = join(values.report, "summary.json");
  if (!existsSync(file)) fail(`${file} not found: run --merge first.`);
  report(readJson(file), values.report);
}

if (!values.base || !values.head) {
  fail("Usage: run.mjs --base <storybook-static> --head <storybook-static>");
}
for (const directory of [values.base, values.head]) {
  if (!existsSync(join(directory, "index.json"))) {
    fail(`${directory}/index.json not found: build Storybook first.`);
  }
}
const out = resolve(values.out);
mkdirSync(out, { recursive: true });
const baseShots = shots(
  await capture(out, values.base, "base", { retries: 0, update: "all" }),
);
// A changed head shot is taken up to twice more: a real change differs every
// time, while the rare animation that is not fully frozen usually matches on
// a retry. Those are counted as "Matched on retry".
const headShots = shots(
  await capture(out, values.head, "head", { retries: 2, update: "none" }),
);
if (baseShots.length + headShots.length === 0 && !process.env.VISUAL_DIFF_ONLY) {
  fail("No shot was captured: check the Storybook builds and the shard.");
}
let summary = compare(baseShots, headShots);
// Every changed shot's base is captured again and compared with its first
// capture: a story that does not render the same way twice is unstable, and
// its "change" is noise that no one should approve.
if (summary.changed.length > 0) {
  const recheck = await capture(out, values.base, "base-recheck", {
    retries: 0,
    titles: summary.changed.map((row) => row.title),
    update: "none",
  });
  summary = markUnstable(summary, shots(recheck));
}
summary.changed = copyImages(summary.changed, out, out, "sheet");
summary.unstable = copyImages(summary.unstable, out, out, "sheet");
writeJson(join(out, "summary.json"), summary);
report(summary, out);
