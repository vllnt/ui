/**
 * Renders component share cards through the real `/api/og` route handler and
 * checks each one: a 2400×1260 PNG, under 1 MB, rendered in under 2 s.
 *
 * Usage, from apps/registry: `tsx scripts/render-og-cards.ts <out-dir>`.
 * The cards land in `<out-dir>/<case>.png`; the script exits 1 when a check
 * fails. It covers the hard cases (long title, French copy, no description, a
 * native component, a chart) and one component for every other preview kind.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import matter from "gray-matter";
import { NextRequest } from "next/server";

import { GET } from "../app/api/og/route";
import { generateOGImageURL } from "../lib/og";
import { getOgPreviewKind, OG_PREVIEW_KINDS } from "../lib/og-preview-kind";
import { findComponent, registry } from "../lib/registry";

const MAX_BYTES = 1024 * 1024;
const MAX_MS = 2000;
const WIDTH = 2400;
const HEIGHT = 1260;

type Case = {
  readonly description: "en" | "fr" | "none";
  readonly name: string;
  readonly slug: string;
};

const ACCEPTANCE_CASES: readonly Case[] = [
  { description: "en", name: "long-title", slug: "routing-assignment-panel" },
  { description: "fr", name: "fr", slug: "date-picker" },
  { description: "none", name: "no-description", slug: "dialog" },
  { description: "en", name: "native", slug: "button" },
  { description: "en", name: "chart", slug: "bar-chart" },
];

/** One more component for each preview kind the acceptance cases miss. */
function kindCases(): Case[] {
  const covered = new Set(
    ACCEPTANCE_CASES.map(({ slug }) => {
      const item = findComponent(slug);
      return item ? getOgPreviewKind(item) : "tile";
    }),
  );
  return OG_PREVIEW_KINDS.filter((kind) => !covered.has(kind)).flatMap(
    (kind) => {
      const item = registry.items.find(
        (candidate) => getOgPreviewKind(candidate) === kind,
      );
      return item
        ? [{ description: "en" as const, name: `kind-${kind}`, slug: item.name }]
        : [];
    },
  );
}

async function localizedDescription(
  slug: string,
  locale: "en" | "fr",
): Promise<string | undefined> {
  const file = path.join("content", "components", slug, `${locale}.mdx`);
  const { data } = matter(await readFile(file, "utf8"));
  const { description } = data;
  return typeof description === "string" ? description : undefined;
}

/** Width and height from the PNG IHDR chunk. */
function pngSize(png: Buffer): { height: number; width: number } {
  return { height: png.readUInt32BE(20), width: png.readUInt32BE(16) };
}

async function renderCase(
  outDirectory: string,
  { description, name, slug }: Case,
): Promise<string[]> {
  const component = findComponent(slug);
  if (!component) return [`${name}: unknown slug ${slug}`];
  const text =
    description === "none"
      ? undefined
      : await localizedDescription(slug, description);
  const url = new URL(
    generateOGImageURL({
      category: component.category,
      description: text,
      slug,
      title: component.title,
      type: "component",
    }),
    "http://localhost",
  );

  const started = performance.now();
  const response = await GET(new NextRequest(url));
  const png = Buffer.from(await response.arrayBuffer());
  const elapsed = Math.round(performance.now() - started);
  await writeFile(path.join(outDirectory, `${name}.png`), png);

  const { height, width } = pngSize(png);
  const failures = [
    response.status === 200 ? "" : `status ${String(response.status)}`,
    width === WIDTH && height === HEIGHT
      ? ""
      : `size ${String(width)}x${String(height)}`,
    png.byteLength < MAX_BYTES ? "" : `${String(png.byteLength)} bytes`,
    elapsed < MAX_MS ? "" : `${String(elapsed)} ms`,
    response.headers.get("cache-control")?.includes("immutable")
      ? ""
      : "cache-control is not immutable",
  ].filter(Boolean);

  console.log(
    `${failures.length > 0 ? "FAIL" : "ok  "} ${name.padEnd(16)} ${slug.padEnd(26)} ${String(Math.round(png.byteLength / 1024)).padStart(4)} KB ${String(elapsed).padStart(5)} ms`,
  );
  return failures.map((failure) => `${name}: ${failure}`);
}

async function main(): Promise<void> {
  const outDirectory = process.argv[2];
  if (!outDirectory) {
    throw new Error("Usage: tsx scripts/render-og-cards.ts <out-dir>");
  }
  await mkdir(outDirectory, { recursive: true });

  const failures: string[] = [];
  for (const testCase of [...ACCEPTANCE_CASES, ...kindCases()]) {
    failures.push(...(await renderCase(outDirectory, testCase)));
  }
  if (failures.length > 0) {
    console.error(failures.join("\n"));
    process.exitCode = 1;
  }
}

await main();
