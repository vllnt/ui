import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, isAbsolute, join, sep } from "node:path";
import { fileURLToPath } from "node:url";

import postcss from "postcss";
import tailwindcss from "tailwindcss";
import { afterEach, describe, expect, it } from "vitest";

import preset from "./tailwind-preset";

const presetDirectory = dirname(fileURLToPath(import.meta.url));
const installs: string[] = [];

afterEach(() => {
  installs.splice(0).forEach((directory) => {
    rmSync(directory, { force: true, recursive: true });
  });
});

/**
 * A folder laid out like the compiled package in an app's `node_modules`: one
 * component file with a class of its own, and the two data files the preset
 * leaves out, each listing a class no component uses.
 */
function installedDistribution(): string {
  const root = mkdtempSync(join(tmpdir(), "preset-content-"));
  installs.push(root);
  const distribution = join(root, "node_modules", "@vllnt", "ui", "dist");
  const files = {
    "components/banner.js": 'export const bar = "border-warning/40";',
    "lib/tailwind-merge-config.js": 'export const groups = ["flow-root"];',
    "tailwind-animate.js": 'export const names = ["animate-in"];',
  };
  Object.entries(files).forEach(([file, source]) => {
    mkdirSync(dirname(join(distribution, file)), { recursive: true });
    writeFileSync(join(distribution, file), source);
  });
  return distribution;
}

/** The CSS of an app whose own file uses `p-7`, scanning `content` as well. */
async function appStylesheet(content: readonly string[]): Promise<string> {
  const result = await postcss([
    tailwindcss({
      content: [{ extension: "html", raw: '<p class="p-7">' }, ...content],
      presets: [preset],
    }),
  ]).process("@tailwind utilities;", { from: undefined });
  return result.css;
}

/*
 * Tailwind 3 ignores a preset's `content` once the app's config sets its own,
 * so an app spreads `content` into its list. The globs are absolute (they name
 * the installed package wherever it lives), cover the compiled components and
 * leave out the two files that list class names as data.
 */
describe("content globs in the published preset", () => {
  const [include, ...exclude] = preset.content;

  it("scans every compiled file next to the preset", () => {
    expect(include).toMatch(/\*\*[\\/]\*\.js$/);
    expect(isAbsolute(include ?? "")).toBe(true);
    expect(dirname(include ?? "")).toBe(
      dirname(fileURLToPath(import.meta.url)) + sep + "**",
    );
  });

  it("leaves out the files that list class names as data", () => {
    expect(exclude).toHaveLength(2);
    expect(exclude.every((glob) => glob.startsWith("!"))).toBe(true);
    expect(exclude.map((glob) => basename(glob))).toEqual([
      "tailwind-animate.js",
      "tailwind-merge-config.js",
    ]);
  });

  it("is a plain string list an app can spread into its own", () => {
    const app = ["./app/**/*.{ts,tsx}", ...preset.content];
    expect(app).toHaveLength(preset.content.length + 1);
    expect(app.every((glob) => typeof glob === "string")).toBe(true);
  });

  it("builds the app's classes and the components' from an installed package", async () => {
    const distribution = installedDistribution();
    const output = await appStylesheet(
      preset.content.map((glob) => glob.replace(presetDirectory, distribution)),
    );
    expect(output).toContain(".p-7");
    expect(output).toContain(".border-warning\\/40");
  });

  it("adds no class from the files that list class names as data", async () => {
    const distribution = installedDistribution();
    const output = await appStylesheet(
      preset.content.map((glob) => glob.replace(presetDirectory, distribution)),
    );
    expect(output).not.toContain(".flow-root");
    expect(output).not.toContain(".animate-in");
  });

  it("would add them if the exclusions were missing", async () => {
    const distribution = installedDistribution();
    const output = await appStylesheet([
      (include ?? "").replace(presetDirectory, distribution),
    ]);
    expect(output).toContain(".flow-root");
    expect(output).toContain(".animate-in");
  });
});

/*
 * The workbench roles of the default theme (issue #768) reach Tailwind as
 * colours with alpha. `composer` reads `--composer-border`; the other names are
 * the role names. The list is the contract: a rename here is a breaking change.
 */

const ROLES: readonly (readonly [className: string, variable: string])[] = [
  ["bg-sidebar", "--sidebar"],
  ["bg-pill", "--pill"],
  ["border-pill-border", "--pill-border"],
  ["border-composer", "--composer-border"],
  ["text-status-needs-you", "--status-needs-you"],
  ["text-status-unread", "--status-unread"],
  ["text-status-failed", "--status-failed"],
  ["text-status-done", "--status-done"],
  ["text-status-ring", "--status-ring"],
];

async function css(classes: readonly string[]): Promise<string> {
  const result = await postcss([
    tailwindcss({
      ...preset,
      content: [{ extension: "html", raw: `<i class="${classes.join(" ")}">` }],
    }),
  ]).process("@tailwind utilities;", { from: undefined });
  return result.css;
}

describe("workbench colours in the published preset", () => {
  it.each(ROLES)("maps %s to oklch(var(%s))", async (className, variable) => {
    const output = await css([className]);
    expect(output).toContain(`oklch(var(${variable}) / var(--tw-`);
  });

  it("takes an alpha modifier", async () => {
    expect(await css(["bg-status-done/50"])).toContain(
      "oklch(var(--status-done) / 0.5)",
    );
  });
});

/*
 * Flat default theme (issue #768): every shadow step and the large radius
 * steps read theme tokens, so a component's raw `shadow-lg` or `rounded-2xl`
 * follows the theme. The empty shadow token is `0 0 #0000`, not `none`: a
 * `shadow-*` utility writes a list (ring offset, ring, shadow) and `none`
 * would make the whole declaration invalid, focus rings included.
 */
const SHADOWS: readonly (readonly [className: string, variable: string])[] = [
  ["shadow-sm", "--shadow-raised"],
  ["shadow", "--shadow-raised"],
  ["shadow-md", "--shadow-overlay"],
  ["shadow-lg", "--shadow-overlay"],
  ["shadow-xl", "--shadow-floating"],
  ["shadow-2xl", "--shadow-floating"],
];

const RADII = ["rounded-xl", "rounded-2xl", "rounded-3xl"] as const;

describe("flat shadows and radii in the published preset", () => {
  it.each(SHADOWS)("maps %s to var(%s)", async (className, variable) => {
    const output = await css([className]);
    expect(output).toContain(`--tw-shadow: var(${variable})`);
    expect(output).toContain(
      "box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow)",
    );
  });

  it.each(RADII)("maps %s to the surface radius", async (className) => {
    expect(await css([className])).toContain(
      "border-radius: var(--radius-surface)",
    );
  });
});
