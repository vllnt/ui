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

/** The allowance file name for a branch: `t3/foo` -> `t3-foo.json`. */
export function allowanceFileName(branch) {
  const slug = branch.replaceAll(/[^\w.-]+/g, "-").replaceAll(/^-+|-+$/g, "");
  return `${slug || "my-branch"}.json`;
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
 * A check main does not have yet is reported as new and not gated.
 */
export function compareSizes({ allowances = {}, base, freeGrowthBytes, head }) {
  return Object.entries(head.checks).map(([name, now]) => {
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
    const allowed = Math.max(freeGrowthBytes, allowances[name] ?? 0);
    let status = "ok";
    if (delta > allowed) status = "over";
    else if (delta < 0) status = "saved";
    return {
      allowed,
      before,
      delta,
      gzipDelta: now.gzipBytes - before.gzipBytes,
      name,
      now,
      status,
    };
  });
}

const statusText = {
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
      formatBytes(row.now.bytes),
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
    over.map((row) => [row.name, Math.ceil(row.delta / 100) * 100]),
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
        `  ${row.name}: ${formatBytes(row.delta, { signed: true })} (allowed ${formatBytes(row.allowed, { signed: true })}).`,
    ),
    "First try to shrink it: find what grew with esbuild --metafile, load a heavy dependency with import(), and never import the package barrel from inside src.",
    `If the growth is intended, add packages/ui/size-allowances/${allowanceFile} so the reviewer sees it in the diff:`,
    content,
    "Do not edit size-budget.json: its maxBytes are long-term ceilings, re-set at a release.",
  ].join("\n");
}
