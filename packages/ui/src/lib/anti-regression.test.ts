import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
  type ApiMutationSummary,
  type ApiRegressionBaseline,
  extractCssCustomProperties,
  loadApiRegressionContext,
  type PackageManifest,
  runApiRegressionMutations,
  verifyApiContract,
} from "../../scripts/check-api-regression.mjs";
import { collectSubpaths } from "../../scripts/subpaths";

const packageDirectory = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const repoRoot = resolve(packageDirectory, "../..");

function collectDesignTokenCssVariables(node: unknown, out: Set<string>): void {
  if (!node || typeof node !== "object") return;
  const record = node as Record<string, unknown>;
  if (
    typeof record.cssVariable === "string" &&
    record.cssVariable.startsWith("--")
  ) {
    out.add(record.cssVariable);
  }
  Object.values(record).forEach((value) => {
    collectDesignTokenCssVariables(value, out);
  });
}

function buildLiveSourceSnapshot(): {
  baseline: ApiRegressionBaseline;
  distributionFiles: Map<string, string>;
  extractedExports: {
    declarationExports: string[];
    runtimeExports: string[];
    valueDeclarationExports: string[];
  };
  manifest: PackageManifest;
  stableExports: string[];
  stylesCss: string;
  subpaths: string[];
} {
  const context = loadApiRegressionContext({
    packageDir: packageDirectory,
    repoRoot,
  });
  const manifest = JSON.parse(
    readFileSync(join(packageDirectory, "package.json"), "utf8"),
  ) as PackageManifest;
  const stylesCss = readFileSync(join(packageDirectory, "styles.css"), "utf8");
  const subpaths = collectSubpaths(
    readFileSync(join(packageDirectory, "src/components/index.ts"), "utf8"),
    readFileSync(join(packageDirectory, "src/index.ts"), "utf8"),
  )
    .map(({ name }) => name)
    .sort();

  const distributionFiles = new Map<string, string>([
    ["dist/adapters/next.d.ts", "export declare const NextAdapter: unknown;\n"],
    [
      "dist/adapters/next.js",
      'import NextLink from "next/link.js";\nexport const NextAdapter = NextLink;\n',
    ],
    [
      "dist/components/atoms/button/button.js",
      "export const Button = () => null;\n",
    ],
    [
      "dist/index.js",
      'export { Button } from "./components/atoms/button/button.js";\n',
    ],
  ]);

  const valueExports = context.stableExports.filter(
    (name) => !name.endsWith("Props"),
  );

  return {
    baseline: context.baseline,
    distributionFiles,
    extractedExports: {
      declarationExports: [...context.stableExports],
      runtimeExports: [...valueExports],
      valueDeclarationExports: [...valueExports],
    },
    manifest,
    stableExports: context.stableExports,
    stylesCss,
    subpaths,
  };
}

function assertEmpiricalCatchRate(summary: ApiMutationSummary): void {
  if (!summary.ok || summary.caught < summary.total || summary.catchRate < 1) {
    throw new Error(
      `Anti-regression catch rate below 100%: ${summary.caught}/${summary.total} (${Math.round(summary.catchRate * 100)}%).`,
    );
  }
}

describe("anti-regression Layer 1 contract lock", () => {
  it("extracts unique sorted CSS custom properties while ignoring comments", () => {
    const css = [
      "/* --commented-out: 1 0 0; */",
      "@property --vllnt-angle { syntax: '<angle>'; }",
      ":root { --primary: 0 0 0; --background: 1 0 0; --primary: 0 0 0; }",
      ".dark { --foreground: 1 0 0; }",
    ].join("\n");

    expect(extractCssCustomProperties(css)).toEqual([
      "--background",
      "--foreground",
      "--primary",
      "--vllnt-angle",
    ]);
  });

  it("keeps anti-regression-baseline.json aligned with live styles.css, tokens.json, package.json, and barrel subpaths", () => {
    const snapshot = buildLiveSourceSnapshot();

    expect(snapshot.baseline.stableVersion).toBe("0.4.0");
    expect(snapshot.stableExports).toHaveLength(1635);
    expect(snapshot.baseline.requiredSubpaths).toEqual(snapshot.subpaths);

    const declaredCssProperties = new Set(
      extractCssCustomProperties(snapshot.stylesCss),
    );
    const missingFromStyles =
      snapshot.baseline.requiredCssCustomProperties.filter(
        (property) => !declaredCssProperties.has(property),
      );

    expect(missingFromStyles).toEqual([]);

    const designTokens: unknown = JSON.parse(
      readFileSync(join(repoRoot, "packages/design/tokens.json"), "utf8"),
    );
    const tokenVariables = new Set<string>();
    collectDesignTokenCssVariables(designTokens, tokenVariables);
    const baselineCssSet = new Set(
      snapshot.baseline.requiredCssCustomProperties,
    );
    const unlockedTokenVariables = [...tokenVariables].filter(
      (variable) => !baselineCssSet.has(variable),
    );

    expect(unlockedTokenVariables).toEqual([]);

    const contract = verifyApiContract({
      baseline: snapshot.baseline,
      distFilesOverride: snapshot.distributionFiles,
      exportsOverride: snapshot.extractedExports,
      manifestOverride: snapshot.manifest,
      packageDir: packageDirectory,
      stableExports: snapshot.stableExports,
      stylesCssOverride: snapshot.stylesCss,
      subpathsOverride: snapshot.subpaths,
    });

    expect(contract.ok).toBe(true);
    expect(contract.failures).toEqual([]);
  });

  it("catches every planted Layer 1 regression with exact diagnostics (6/6 = 100%)", () => {
    const snapshot = buildLiveSourceSnapshot();

    const mutationResult = runApiRegressionMutations({
      baseline: snapshot.baseline,
      packageDir: packageDirectory,
      snapshot: {
        distFiles: snapshot.distributionFiles,
        extractedExports: snapshot.extractedExports,
        manifest: snapshot.manifest,
        stylesCss: snapshot.stylesCss,
        subpaths: snapshot.subpaths,
      },
      stableExports: snapshot.stableExports,
    });

    expect(mutationResult.total).toBe(6);
    expect(mutationResult.caught).toBe(6);
    expect(mutationResult.catchRate).toBe(1);
    expect(mutationResult.ok).toBe(true);

    const byId = new Map(
      mutationResult.cases.map((entry) => [entry.id, entry]),
    );

    expect(byId.get("api-drop-runtime-export")?.failedCheckIds).toContain(
      "runtime-declaration-parity",
    );
    expect(byId.get("api-drop-declaration-export")?.failedCheckIds).toEqual(
      expect.arrayContaining(["stable-exports", "runtime-declaration-parity"]),
    );
    expect(byId.get("api-drop-static-export")?.failedCheckIds).toContain(
      "static-exports",
    );
    expect(byId.get("api-strip-css-custom-property")?.failedCheckIds).toContain(
      "css-custom-properties",
    );
    expect(byId.get("api-leak-next-import")?.failedCheckIds).toContain(
      "no-next-leak",
    );
    expect(
      byId.get("api-forbidden-dep-and-non-optional-next")?.failedCheckIds,
    ).toEqual(
      expect.arrayContaining(["forbidden-dependencies", "required-peers"]),
    );

    expect(() => {
      assertEmpiricalCatchRate(mutationResult);
    }).not.toThrow();
  });

  it("fails closed when the empirical mutation catch rate drops below 100%", () => {
    const degraded: ApiMutationSummary = {
      cases: [
        {
          caught: false,
          description: "Simulated escaped mutation",
          expectedCheckIds: ["stable-exports"],
          failedCheckIds: [],
          id: "escaped-mutation",
          messages: [],
        },
      ],
      catchRate: 0.8,
      caught: 4,
      ok: false,
      total: 5,
    };

    expect(() => {
      assertEmpiricalCatchRate(degraded);
    }).toThrow(/below 100%/);
  });
});
