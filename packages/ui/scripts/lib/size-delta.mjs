/**
 * Pure helpers for the per-PR bundle-size delta (scripts/check-size.mjs).
 * No file system, git or network here, so `size-delta.test.mjs` runs them with
 * plain `node --test`.
 *
 * A size record is `{ sha, checks: { [checkName]: { bytes, gzipBytes } },
 * allowances: [fileName] }`: what one commit measured, plus the allowance
 * files it already had (those belong to earlier PRs and never count again).
 */

/** Formats a byte count, signed when `signed` is set: "1,234 B", "+56 B". */
export function formatBytes(bytes, { signed = false } = {}) {
  const sign = signed && bytes > 0 ? "+" : "";
  return `${sign}${bytes.toLocaleString("en-US")} B`;
}

/**
 * The allowance file name for a branch: `t3/foo` -> `t3-foo.json`. When main
 * already has that file (an earlier PR on a branch of the same name), it
 * suggests `t3-foo-2.json`, `t3-foo-3.json`, ...
 */
export function allowanceFileName(branch, taken = []) {
  const slug =
    branch.replaceAll(/[^\w.-]+/g, "-").replaceAll(/^-+|-+$/g, "") ||
    "my-branch";
  const used = new Set(taken);
  let name = `${slug}.json`;
  for (let index = 2; used.has(name); index += 1) {
    name = `${slug}-${index}.json`;
  }
  return name;
}

/**
 * Picks main's size record among the artifacts named `size-report-<sha>`:
 * only one uploaded by a run of this repository (not a fork) on exactly that
 * commit counts. A PR run runs on the PR's own head commit, so it cannot pass
 * for main's record even if it uploads an artifact with the same name.
 */
export function pickRecordArtifact(artifacts, sha) {
  return (
    artifacts.find(
      (artifact) =>
        artifact.name === `size-report-${sha}` &&
        !artifact.expired &&
        artifact.workflow_run?.head_sha === sha &&
        artifact.workflow_run.repository_id !== undefined &&
        artifact.workflow_run.head_repository_id ===
          artifact.workflow_run.repository_id,
    ) ?? null
  );
}

/**
 * Measures each check with `measureOne(check)`. With `skipMissingExports`
 * (measuring a base commit with this change's checks), a check whose export
 * the base does not have yet is left out, so it is reported as new.
 */
export async function measureChecks(
  checks,
  measureOne,
  { skipMissingExports = false } = {},
) {
  const results = {};
  for (const check of checks) {
    try {
      // react-doctor-disable-next-line react-doctor/async-await-in-loop -- measureOne rewrites one shared entry file, so the checks must run one at a time
      results[check.name] = await measureOne(check);
    } catch (error) {
      if (!skipMissingExports || !/No matching export/.test(String(error))) {
        throw error;
      }
    }
  }
  return results;
}

/**
 * Validates one allowance file's JSON. Returns `{ bytes, errors }`, where
 * `bytes` maps check names to the growth the file accepts.
 */
export function parseAllowance(fileName, json, checkNames) {
  const errors = [];
  const where = `size-allowances/${fileName}`;
  if (typeof json?.reason !== "string" || json.reason.trim() === "") {
    errors.push(`${where}: "reason" must say why this PR needs the bytes.`);
  }
  const bytes = {};
  const entries =
    json?.bytes && typeof json.bytes === "object" && !Array.isArray(json.bytes)
      ? Object.entries(json.bytes)
      : [];
  if (entries.length === 0) {
    errors.push(
      `${where}: "bytes" must map a check name to the growth it allows, e.g. { "* (every export, up front)": 5300 }.`,
    );
  }
  for (const [name, value] of entries) {
    if (!checkNames.includes(name)) {
      errors.push(
        `${where}: "${name}" is not a check name. Use one of: ${checkNames.join(", ")}.`,
      );
    } else if (!Number.isInteger(value) || value <= 0) {
      errors.push(
        `${where}: "${name}" must be a positive whole number of bytes.`,
      );
    } else {
      bytes[name] = value;
    }
  }
  return { bytes, errors };
}

/**
 * Sums the allowances this change adds: files present now that the base
 * record does not list. Returns `{ bytes, errors, files }`.
 */
export function collectAllowances({ baseFiles, checkNames, files }) {
  const known = new Set(baseFiles);
  const bytes = {};
  const errors = [];
  const added = files.filter(({ name }) => !known.has(name));
  for (const { json, name } of added) {
    const parsed = parseAllowance(name, json, checkNames);
    errors.push(...parsed.errors);
    for (const [check, value] of Object.entries(parsed.bytes)) {
      bytes[check] = (bytes[check] ?? 0) + value;
    }
  }
  return {
    bytes,
    errors,
    files: added.map(({ json, name }) => ({ name, reason: json?.reason })),
  };
}

/**
 * Compares this change's sizes with main's. A check passes when it grew by at
 * most `freeGrowthBytes`, or by at most the allowance this change adds for it.
 * A check named in `gzipGated` must also keep its gzip growth within the same
 * amount. A check main does not have yet is reported as new and not gated; a
 * check main has that this change lacks (renamed or removed) is reported as
 * missing.
 */
export function compareSizes({
  allowances = {},
  base,
  freeGrowthBytes,
  gzipGated = [],
  head,
}) {
  const missing = Object.entries(base.checks)
    .filter(([name]) => !(name in head.checks))
    .map(([name, before]) => ({
      allowed: null,
      before,
      delta: null,
      gzipDelta: null,
      name,
      now: null,
      status: "missing",
    }));
  const present = Object.entries(head.checks).map(([name, now]) => {
    const before = base.checks[name];
    if (!before) {
      return {
        allowed: null,
        before: null,
        delta: null,
        gzipDelta: null,
        name,
        now,
        status: "new",
      };
    }
    const delta = now.bytes - before.bytes;
    const gzipDelta = now.gzipBytes - before.gzipBytes;
    const allowed = Math.max(freeGrowthBytes, allowances[name] ?? 0);
    const gatedGrowth = gzipGated.includes(name)
      ? Math.max(delta, gzipDelta)
      : delta;
    let status = "ok";
    if (gatedGrowth > allowed) status = "over";
    else if (delta < 0) status = "saved";
    return {
      allowed,
      before,
      delta,
      gatedGrowth,
      gzipDelta,
      name,
      now,
      status,
    };
  });
  return [...present, ...missing];
}

const statusText = {
  missing: "MISSING: renamed or removed, not gated",
  new: "new check",
  ok: "ok",
  over: "OVER: needs an allowance",
  saved: "saved",
};

/** Table cells for the delta rows, shared by the log and the job summary. */
export function deltaTable(rows) {
  return [
    [
      "check",
      "main",
      "this change",
      "change",
      "gzip change",
      "allowed",
      "status",
    ],
    ...rows.map((row) => [
      row.name,
      row.before ? formatBytes(row.before.bytes) : "-",
      row.now ? formatBytes(row.now.bytes) : "-",
      row.delta === null ? "-" : formatBytes(row.delta, { signed: true }),
      row.gzipDelta === null
        ? "-"
        : formatBytes(row.gzipDelta, { signed: true }),
      row.allowed === null ? "-" : formatBytes(row.allowed, { signed: true }),
      statusText[row.status],
    ]),
  ];
}

/** Aligns table cells for a plain-text log. */
export function textTable(table) {
  const widths = table[0].map((_, column) =>
    Math.max(...table.map((cells) => cells[column].length)),
  );
  return table
    .map((cells) =>
      cells
        .map((cell, column) =>
          column === 0
            ? cell.padEnd(widths[column])
            : cell.padStart(widths[column]),
        )
        .join("  "),
    )
    .join("\n");
}

/** Renders table cells as a GitHub-flavoured Markdown table. */
export function markdownTable(table) {
  const escape = (cell) =>
    cell.replaceAll("|", String.raw`\|`).replaceAll("*", String.raw`\*`);
  const [header, ...body] = table;
  return [
    `| ${header.join(" | ")} |`,
    `| ${header.map((_, column) => (column === 0 ? "---" : "---:")).join(" | ")} |`,
    ...body.map((cells) => `| ${cells.map(escape).join(" | ")} |`),
  ].join("\n");
}

/**
 * The failure text for checks that grew past what they may: names the
 * allowance file to add, with its content ready to paste.
 */
export function overMessage({ allowanceFile, freeGrowthBytes, over }) {
  const bytes = Object.fromEntries(
    over.map((row) => [row.name, Math.ceil(row.gatedGrowth / 100) * 100]),
  );
  const content = JSON.stringify(
    { reason: "<why this PR needs the bytes>", bytes },
    null,
    2,
  );
  return [
    `✗ Bundle size grew more than ${formatBytes(freeGrowthBytes)} over main (scripts/check-size.mjs):`,
    ...over.map(
      (row) =>
        `  ${row.name}: ${formatBytes(row.delta, { signed: true })}, gzip ${formatBytes(row.gzipDelta, { signed: true })} (allowed ${formatBytes(row.allowed, { signed: true })}).`,
    ),
    "First try to shrink it: find what grew with esbuild --metafile, load a heavy dependency with import(), and never import the package barrel from inside src.",
    `If the growth is intended, add packages/ui/size-allowances/${allowanceFile} so the reviewer sees it in the diff:`,
    content,
    "Do not edit size-budget.json: its maxBytes are long-term ceilings, re-set at a release.",
  ].join("\n");
}
