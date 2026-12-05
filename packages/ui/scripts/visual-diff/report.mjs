/**
 * Pure functions behind the visual diff: they sort shots into results, merge
 * shard summaries, decide the verdict and render the job summary, the PR
 * comment and the contact sheet. `run.mjs` does the I/O; `report.test.mjs`
 * covers every case.
 *
 * A shot title is `<story id> <theme>[ <state>]`, for example
 * `button--primary dark hover`.
 */

/**
 * A shot with this many differing pixels or fewer is listed as tiny and does
 * not fail the diff: on CI, a glyph can land one pixel differently between
 * two captures of the same build, and no visible change is that small.
 */
export const TINY_PIXELS = 3;

/** Starts every PR comment this job writes, so the next run finds and updates it. */
export const COMMENT_MARKER = "<!-- visual-diff-report -->";

/** The label a person adds to approve changed shots. It never approves unstable ones. */
export const APPROVAL_LABEL = "visual-change-approved";

const LISTS = ["changed", "errors", "new", "removed", "retried", "tiny", "unstable"];

/** An empty summary: every list empty, no shot the same. */
export const emptySummary = () => ({
  ...Object.fromEntries(LISTS.map((key) => [key, []])),
  same: 0,
});

export const plain = (text) => text.replaceAll(/\u001B\[\d+m/g, "");

const firstLine = (text) => text.split("\n")[0] ?? "";

/** `button--primary dark hover` → `button--primary`. */
export const storyOf = (title) => title.split(" ")[0];

/** `button--primary dark hover` → `dark hover`. */
export const shotOf = (title) => title.split(" ").slice(1).join(" ");

/**
 * Picks the before, after and diff images that Playwright attached to a
 * failed screenshot comparison.
 */
const imagesOf = (result) => {
  const images = {};
  for (const attachment of result?.attachments ?? []) {
    const kind = /-(expected|actual|diff)\.png$/.exec(attachment.name ?? "")?.[1];
    if (kind && attachment.path) images[kind] = attachment.path;
  }
  return images;
};

/**
 * Flattens a Playwright JSON report into one entry per shot: its title, the
 * status of its last attempt, how many attempts it took, the error message
 * and the images of the last attempt.
 */
export function shots(report) {
  const found = [];
  const walk = (suite) => {
    for (const spec of suite.specs ?? []) {
      const results = spec.tests[0]?.results ?? [];
      const result = results.at(-1);
      found.push({
        attempts: results.length,
        images: imagesOf(result),
        message: plain(result?.error?.message ?? ""),
        status: result?.status ?? "skipped",
        title: spec.title,
      });
    }
    for (const child of suite.suites ?? []) walk(child);
  };
  for (const suite of report.suites ?? []) walk(suite);
  return found;
}

/** `1234 px`, or the size mismatch, from a failed comparison's message. */
const pixelDetail = (message) => {
  const pixels = /(\d+) pixels \(ratio/.exec(message)?.[1];
  return {
    detail: pixels
      ? `${pixels} px`
      : (/Expected an image[^\n]*/.exec(message)?.[0] ?? "size"),
    pixels: pixels === undefined ? undefined : Number(pixels),
  };
};

const isPixelDiff = (message) => /pixels \(ratio|Expected an image/.test(message);

/** Sorts every head shot into same, changed, tiny, new or failed, against base. */
export function compare(baseShots, headShots) {
  const base = new Map(baseShots.map((shot) => [shot.title, shot]));
  const summary = emptySummary();
  for (const shot of headShots) {
    const before = base.get(shot.title);
    if (shot.status === "passed") {
      summary.same += 1;
      if (shot.attempts > 1) summary.retried.push({ title: shot.title });
    } else if (before && before.status !== "passed") {
      summary.errors.push({
        reason: `base: ${firstLine(before.message)}`,
        title: shot.title,
      });
    } else if (shot.message.includes("snapshot doesn't exist")) {
      summary.new.push({ title: shot.title });
    } else if (isPixelDiff(shot.message)) {
      const { detail, pixels } = pixelDetail(shot.message);
      const list =
        pixels !== undefined && pixels <= TINY_PIXELS ? summary.tiny : summary.changed;
      list.push({ detail, images: shot.images, title: shot.title });
    } else {
      summary.errors.push({
        reason: firstLine(shot.message) || shot.status,
        title: shot.title,
      });
    }
  }
  const headTitles = new Set(headShots.map((shot) => shot.title));
  for (const title of base.keys()) {
    if (!headTitles.has(title)) summary.removed.push({ title });
  }
  return summary;
}

/**
 * Whether a second base capture matched the first: it passed, or it differs
 * by TINY_PIXELS or fewer, the glyph jitter that never fails a diff either.
 */
const baseIsStable = (again) => {
  if (!again || again.status === "passed") return true;
  if (!isPixelDiff(again.message)) return false;
  const { pixels } = pixelDetail(again.message);
  return pixels !== undefined && pixels <= TINY_PIXELS;
};

/**
 * Moves each changed shot whose base did not match itself on a second capture
 * to `unstable`. `recheckShots` is that second base capture, compared with the
 * first. A changed shot with a stable base stays changed, untouched.
 */
export function markUnstable(summary, recheckShots) {
  const recheck = new Map(recheckShots.map((shot) => [shot.title, shot]));
  const changed = [];
  const unstable = [...summary.unstable];
  for (const row of summary.changed) {
    const again = recheck.get(row.title);
    if (baseIsStable(again)) {
      changed.push(row);
      continue;
    }
    unstable.push({
      detail: isPixelDiff(again.message)
        ? `base differs from itself by ${pixelDetail(again.message).detail}`
        : `base re-shoot failed: ${firstLine(again.message) || again.status}`,
      images: again.images,
      title: row.title,
    });
  }
  return { ...summary, changed, unstable };
}

/** Adds the lists and counts of several shard summaries together. */
export function mergeSummaries(parts) {
  const merged = emptySummary();
  for (const part of parts) {
    merged.same += part.same ?? 0;
    for (const key of LISTS) merged[key].push(...(part[key] ?? []));
  }
  return merged;
}

/**
 * The state of every shard, 1 to `total`. `reported` maps a shard number to
 * the status it wrote (`success`, `failure` or `cancelled`) and whether its
 * summary exists. A shard that wrote nothing takes the matrix result when that
 * is `cancelled` or `skipped`, so a run cancelled before a shard started
 * reads as cancelled; otherwise it is `missing`.
 */
export function shardStates(total, reported, matrixResult) {
  const states = [];
  for (let shard = 1; shard <= total; shard++) {
    const entry = reported.get(shard);
    let state;
    if (!entry) {
      state = ["cancelled", "skipped"].includes(matrixResult) ? matrixResult : "missing";
    } else if (entry.status === "success" && !entry.hasSummary) {
      state = "missing";
    } else {
      state = entry.status;
    }
    states.push({ shard, state });
  }
  return states;
}

const incompleteShards = (summary) =>
  (summary.shards ?? []).filter((entry) => entry.state !== "success");

const changeCount = (summary) => summary.changed.length + summary.removed.length;

const storyList = (rows) => [...new Set(rows.map((row) => storyOf(row.title)))].join(", ");

/**
 * The job's result. `exit` is 0 to pass; `kind` names the result; `approvable`
 * says whether the approval label can turn it into a pass. Only changed and
 * removed shots are approvable: an unstable base, a story that failed to
 * render or an unfinished shard never are.
 */
export function verdict(summary, { approved = false } = {}) {
  const shards = incompleteShards(summary);
  if (shards.length > 0) {
    const cancelled = shards.every((entry) => entry.state === "cancelled");
    return {
      approvable: false,
      exit: cancelled ? 5 : 2,
      kind: cancelled ? "cancelled" : "incomplete",
    };
  }
  if (summary.errors.length > 0) return { approvable: false, exit: 3, kind: "errors" };
  if (summary.unstable.length > 0) return { approvable: false, exit: 4, kind: "unstable" };
  if (changeCount(summary) > 0) {
    return approved
      ? { approvable: true, exit: 0, kind: "approved" }
      : { approvable: true, exit: 1, kind: "changed" };
  }
  return { approvable: false, exit: 0, kind: "same" };
}

/**
 * GitHub annotation lines that name what blocks the job, so the error says
 * which story to look at.
 */
export function annotations(summary, { approved = false } = {}) {
  const { kind } = verdict(summary, { approved });
  const lines = [];
  const shards = incompleteShards(summary);
  const cancelled = shards.filter((entry) => entry.state === "cancelled");
  const other = shards.filter((entry) => entry.state !== "cancelled");
  if (cancelled.length > 0) {
    lines.push(
      `::error::Visual Diff was cancelled: shard ${cancelled.map((entry) => entry.shard).join(", ")} did not finish. A newer push usually replaces this run; otherwise re-run the workflow.`,
    );
  }
  if (other.length > 0) {
    lines.push(
      `::error::A visual diff shard did not finish: ${other.map((entry) => `${entry.shard} (${entry.state})`).join(", ")}. Check its log, then re-run the workflow.`,
    );
  }
  if (summary.errors.length > 0) {
    lines.push(
      `::error::Failed to render: ${storyList(summary.errors)}. The ${APPROVAL_LABEL} label cannot approve this: fix the story, or re-run the workflow if the base build failed to render.`,
    );
  }
  if (summary.unstable.length > 0) {
    lines.push(
      `::error::Unstable: ${storyList(summary.unstable)}. Two captures of the base build differ, so the diff cannot tell a change from noise. The ${APPROVAL_LABEL} label cannot approve this: make the story render the same way every time, or tag it visual-skip with a comment saying why.`,
    );
  }
  if (kind === "changed") {
    lines.push(
      `::error::Shots differ from the base build: ${storyList([...summary.changed, ...summary.removed])}. Check each one in the contact sheet. If every change is intended, add the ${APPROVAL_LABEL} label and re-run the Visual Diff job.`,
    );
  }
  if (kind === "approved") {
    lines.push(`::notice::Visual changes approved with the ${APPROVAL_LABEL} label.`);
  }
  return lines;
}

const HEADLINES = {
  approved: (s) => `**Approved:** ${changeCount(s)} shot(s) differ from the base build, and the \`${APPROVAL_LABEL}\` label approves them.`,
  cancelled: () => "**Cancelled:** some shards did not finish, so these results are partial. A newer push usually replaces this run.",
  changed: (s) => `**${changeCount(s)} shot(s) differ from the base build.** If every change is intended, add the \`${APPROVAL_LABEL}\` label and re-run the Visual Diff job.`,
  errors: (s) => `**${s.errors.length} shot(s) failed to render.** The \`${APPROVAL_LABEL}\` label cannot approve this.`,
  incomplete: () => "**Incomplete:** a shard did not finish, so these results are partial.",
  same: (s) =>
    s.tiny.length === 0
      ? "No visual change: every shot is pixel-identical to the base build."
      : `No visible change: ${s.tiny.length} shot(s) differ by ${TINY_PIXELS} pixels or fewer (listed below); every other shot is pixel-identical.`,
  unstable: (s) => `**${s.unstable.length} shot(s) are unstable:** two captures of the base build differ, so a change cannot be told from noise. The \`${APPROVAL_LABEL}\` label cannot approve this.`,
};

/**
 * Text from a capture (an error message, a pixel count) as an inline code
 * span, so a link, an @mention or HTML in it renders as plain text. Backticks
 * become quotes so the span cannot end early; pipes stay escaped, which GFM
 * tables need even inside code.
 */
const cell = (text) => {
  const flat = String(text)
    .replaceAll(/\s+/g, " ")
    .trim()
    .replaceAll("`", "'")
    .replaceAll("|", String.raw`\|`);
  return flat ? `\`${flat}\`` : "";
};

/**
 * One table of shots, at most `limit` rows, with the story id and the shot
 * (theme and state) in their own columns.
 */
const section = (heading, rows, detail, limit) => {
  if (rows.length === 0) return "";
  const shown = rows.slice(0, limit);
  const more = rows.length - shown.length;
  return [
    `\n### ${heading} (${rows.length})\n`,
    "| Story | Shot | |",
    "| --- | --- | --- |",
    ...shown.map(
      (row) => `| \`${storyOf(row.title)}\` | ${shotOf(row.title)} | ${cell(detail(row))} |`,
    ),
    ...(more > 0 ? [`\n…and ${more} more: see the job summary.`] : []),
    "",
  ].join("\n");
};

/**
 * Markdown for the job summary (`full`, every row) or the PR comment (marker
 * first, at most 30 rows per table, so it stays under GitHub's comment limit).
 */
export function toMarkdown(summary, { approved = false, full = true, runUrl, sheetUrl } = {}) {
  const { kind } = verdict(summary, { approved });
  const limit = full ? Number.POSITIVE_INFINITY : 30;
  const shards = summary.shards ?? [];
  const lines = [
    ...(full ? [] : [COMMENT_MARKER]),
    `## Visual diff\n\n${HEADLINES[kind](summary)}\n`,
    `| Same | Changed | Unstable | New | Removed | Failed to render | Matched on retry | Tiny (≤ ${TINY_PIXELS} px) |`,
    "| --- | --- | --- | --- | --- | --- | --- | --- |",
    `| ${summary.same} | ${summary.changed.length} | ${summary.unstable.length} | ${summary.new.length} | ${summary.removed.length} | ${summary.errors.length} | ${summary.retried.length} | ${summary.tiny.length} |\n`,
  ];
  if (incompleteShards(summary).length > 0) {
    lines.push(
      `Shards: ${shards.map((entry) => `${entry.shard} ${entry.state}`).join(" · ")}\n`,
    );
  }
  if (sheetUrl) {
    lines.push(
      `**[Contact sheet](${sheetUrl})**: base, head and diff of every changed and unstable shot (download, unzip, open \`index.html\`).\n`,
    );
  }
  lines.push(
    section("Changed", summary.changed, (row) => row.detail, limit),
    section("Unstable (cannot be approved)", summary.unstable, (row) => row.detail, limit),
    section("Failed to render", summary.errors, (row) => row.reason, limit),
    section("Removed", summary.removed, () => "story gone in head", limit),
    section("New", summary.new, () => "no base shot", limit),
  );
  if (full) {
    lines.push(
      section("Matched on retry", summary.retried, () => "same, after a retry", limit),
      section(`Tiny (≤ ${TINY_PIXELS} px, not failing)`, summary.tiny, (row) => row.detail, limit),
    );
  }
  if (runUrl) lines.push(`\n[Workflow run](${runUrl})`);
  return lines.join("\n");
}

/**
 * What the PR comment job should do: `create` a comment when there is
 * something to look at, only `update` an existing one when everything
 * passed (so a clean PR gets no comment), and leave it alone (`none`) for a
 * cancelled run, which a newer run replaces.
 */
export function commentMode(summary, { approved = false } = {}) {
  const { kind } = verdict(summary, { approved });
  if (kind === "cancelled") return "none";
  if (kind === "same") return "update";
  return "create";
}

const escapeHtml = (text) =>
  String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

/** File name of a shot's image: `button--primary--dark--hover-head.png`. */
export const imageName = (title, kind) =>
  `${title.replaceAll(/[^\w-]+/g, "--")}-${kind}.png`;

/**
 * The contact sheet: one row per changed or unstable shot with its base,
 * head and diff images side by side. Image paths are relative to the page.
 */
export function contactSheetHtml(summary) {
  const figure = (path, caption) =>
    path
      ? `<figure><img loading="lazy" src="${escapeHtml(path)}" alt="${escapeHtml(caption)}"><figcaption>${escapeHtml(caption)}</figcaption></figure>`
      : `<figure class="none"><figcaption>${escapeHtml(caption)}: no image</figcaption></figure>`;
  const rows = (heading, list, captions) =>
    list.length === 0
      ? ""
      : `<h2>${escapeHtml(heading)} (${list.length})</h2>\n${list
          .map(
            (row) =>
              `<section><h3><code>${escapeHtml(storyOf(row.title))}</code> ${escapeHtml(shotOf(row.title))} <small>${escapeHtml(row.detail ?? "")}</small></h3><div class="row">${figure(row.images?.expected, captions[0])}${figure(row.images?.actual, captions[1])}${figure(row.images?.diff, captions[2])}</div></section>`,
          )
          .join("\n")}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Visual diff contact sheet</title>
<style>
:root { color-scheme: light dark; font-family: system-ui, sans-serif; }
body { margin: 16px; }
section { margin: 0 0 32px; }
h3 { font-size: 14px; font-weight: 600; }
small { font-weight: 400; opacity: 0.7; }
.row { display: grid; gap: 8px; grid-template-columns: repeat(3, minmax(0, 1fr)); }
figure { margin: 0; }
figure.none { border: 1px dashed currentColor; opacity: 0.6; padding: 8px; }
img { border: 1px solid #8888; display: block; height: auto; max-width: 100%; }
figcaption { font-size: 12px; opacity: 0.7; }
</style>
</head>
<body>
<h1>Visual diff contact sheet</h1>
${rows("Changed", summary.changed, ["Base", "Head", "Diff"])}
${rows("Unstable: two base captures differ", summary.unstable, ["Base, first capture", "Base, second capture", "Diff"])}
</body>
</html>
`;
}
