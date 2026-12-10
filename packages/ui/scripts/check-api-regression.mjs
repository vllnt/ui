#!/usr/bin/env node
/**
 * Layer 1 — API, Subpath, CSS-Token & Peer Contract Lock + 5 Planted Mutations.
 *
 * Verifies a built or packed `@vllnt/ui` package against
 * `packages/ui/scripts/anti-regression-baseline.json` and the `0.4.0` stable
 * root export snapshot (`apps/registry/scripts/ui-exports/0.4.0.txt`), then
 * executes 5 planted-regression mutations in memory to empirically prove the
 * contract gate catches 100% (5/5) of real breaking regressions.
 *
 * Usage:
 *   node packages/ui/scripts/check-api-regression.mjs [--package-dir <dir>] [--json] [--no-mutations]
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import ts from "typescript";

const defaultScriptsDir = dirname(fileURLToPath(import.meta.url));
const defaultPackageDir = resolve(defaultScriptsDir, "..");
const defaultRepoRoot = resolve(defaultPackageDir, "../..");
const defaultBaselinePath = join(
  defaultScriptsDir,
  "anti-regression-baseline.json",
);

/**
 * Strips CSS block comments so commented-out variables are never treated as
 * live custom property declarations.
 */
function stripCssComments(cssText) {
  return String(cssText).replace(/\/\*[\s\S]*?\*\//g, "");
}

/**
 * Extracts all sorted, unique `--*` CSS custom properties declared in a
 * stylesheet (both property declarations and `@property --name` rules).
 */
export function extractCssCustomProperties(cssText) {
  const cleaned = stripCssComments(cssText);
  const properties = new Set();
  for (const match of cleaned.matchAll(/(?:^|[;{\s])(--[a-zA-Z0-9-]+)\s*:/gm)) {
    properties.add(match[1]);
  }
  for (const match of cleaned.matchAll(/@property\s+(--[a-zA-Z0-9-]+)\b/g)) {
    properties.add(match[1]);
  }
  return [...properties].sort();
}

function resolveRelativeJsModule(fromFile, specifier) {
  if (!specifier.startsWith(".")) return undefined;
  const candidate = resolve(dirname(fromFile), specifier);
  const probes = [
    candidate,
    `${candidate}.js`,
    `${candidate}.mjs`,
    join(candidate, "index.js"),
    join(candidate, "index.mjs"),
  ];
  return probes.find((probe) => existsSync(probe));
}

function collectRuntimeExportsFromJs(entryFile) {
  const exportsSet = new Set();
  const visited = new Set();

  function walk(filePath) {
    const normalized = resolve(filePath);
    if (visited.has(normalized) || !existsSync(normalized)) return;
    visited.add(normalized);

    const source = ts.createSourceFile(
      normalized,
      readFileSync(normalized, "utf8"),
      ts.ScriptTarget.Latest,
    );

    for (const statement of source.statements) {
      if (ts.isExportDeclaration(statement)) {
        const specifier =
          statement.moduleSpecifier &&
          ts.isStringLiteral(statement.moduleSpecifier)
            ? statement.moduleSpecifier.text
            : undefined;
        if (statement.exportClause && ts.isNamedExports(statement.exportClause)) {
          for (const element of statement.exportClause.elements) {
            if (!element.isTypeOnly) {
              exportsSet.add(element.name.text);
            }
          }
        } else if (
          statement.exportClause &&
          ts.isNamespaceExport(statement.exportClause)
        ) {
          exportsSet.add(statement.exportClause.name.text);
        } else if (!statement.exportClause && specifier) {
          const target = resolveRelativeJsModule(normalized, specifier);
          if (target) walk(target);
        }
        continue;
      }

      if (ts.isExportAssignment(statement)) {
        exportsSet.add("default");
        continue;
      }

      const modifiers = ts.canHaveModifiers(statement)
        ? ts.getModifiers(statement)
        : undefined;
      const isExported = modifiers?.some(
        (modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword,
      );
      if (!isExported) continue;

      if (
        modifiers?.some(
          (modifier) => modifier.kind === ts.SyntaxKind.DefaultKeyword,
        )
      ) {
        exportsSet.add("default");
      }

      if (
        (ts.isFunctionDeclaration(statement) ||
          ts.isClassDeclaration(statement)) &&
        statement.name
      ) {
        exportsSet.add(statement.name.text);
      } else if (ts.isVariableStatement(statement)) {
        for (const declaration of statement.declarationList.declarations) {
          if (ts.isIdentifier(declaration.name)) {
            exportsSet.add(declaration.name.text);
          }
        }
      }
    }
  }

  walk(entryFile);
  return [...exportsSet].sort();
}

function collectDeclarationExportsFromDts(entryDtsFile) {
  if (!existsSync(entryDtsFile)) {
    throw new Error(`Missing declaration entrypoint: ${entryDtsFile}`);
  }
  const program = ts.createProgram([entryDtsFile], {
    module: ts.ModuleKind.NodeNext,
    noLib: true,
    types: [],
  });
  const checker = program.getTypeChecker();
  const declaration = program.getSourceFile(entryDtsFile);
  const moduleSymbol = declaration && checker.getSymbolAtLocation(declaration);
  if (!moduleSymbol) {
    throw new Error(`Unable to inspect TypeScript exports of ${entryDtsFile}`);
  }
  const declarationExports = [];
  const valueDeclarationExports = [];
  for (const symbol of checker.getExportsOfModule(moduleSymbol)) {
    declarationExports.push(symbol.name);
    const target =
      (symbol.flags & ts.SymbolFlags.Alias) !== 0
        ? checker.getAliasedSymbol(symbol)
        : symbol;
    if ((target.flags & ts.SymbolFlags.Value) !== 0) {
      valueDeclarationExports.push(symbol.name);
    }
  }
  declarationExports.sort();
  valueDeclarationExports.sort();
  return { declarationExports, valueDeclarationExports };
}

/**
 * Extracts runtime (`dist/index.js`) and TypeScript declaration (`dist/index.d.ts`)
 * root exports from a built or unpacked `@vllnt/ui` directory, including the
 * subset of declaration exports that carry runtime values.
 */
export function extractExportsFromDist(packageDir) {
  const indexJs = join(packageDir, "dist/index.js");
  const indexDts = join(packageDir, "dist/index.d.ts");

  if (!existsSync(indexJs)) {
    throw new Error(`Missing built root runtime module: ${indexJs}`);
  }
  if (!existsSync(indexDts)) {
    throw new Error(`Missing built root declaration module: ${indexDts}`);
  }

  const runtimeExports = collectRuntimeExportsFromJs(indexJs);
  const { declarationExports, valueDeclarationExports } =
    collectDeclarationExportsFromDts(indexDts);

  return {
    declarationExports,
    runtimeExports,
    valueDeclarationExports,
  };
}

function moduleSpecifiersFromSource(fileName, sourceText) {
  const source = ts.createSourceFile(
    fileName,
    sourceText,
    ts.ScriptTarget.Latest,
  );
  const specifiers = new Set(
    source.referencedFiles.map(({ fileName: referenced }) =>
      isAbsolute(referenced) ? referenced : `./${referenced}`,
    ),
  );

  function visit(node) {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      specifiers.add(node.moduleSpecifier.text);
    } else if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) &&
          node.expression.text === "require")) &&
      node.arguments[0] &&
      ts.isStringLiteralLike(node.arguments[0])
    ) {
      specifiers.add(node.arguments[0].text);
    } else if (
      ts.isExternalModuleReference(node) &&
      node.expression &&
      ts.isStringLiteral(node.expression)
    ) {
      specifiers.add(node.expression.text);
    } else if (
      ts.isImportTypeNode(node) &&
      ts.isLiteralTypeNode(node.argument) &&
      ts.isStringLiteral(node.argument.literal)
    ) {
      specifiers.add(node.argument.literal.text);
    }
    ts.forEachChild(node, visit);
  }

  visit(source);
  return [...specifiers];
}

function isNextSpecifier(specifier) {
  return specifier === "next" || specifier.startsWith("next/");
}

function isAdapterRelativePath(relPath) {
  const normalized = relPath.replaceAll("\\", "/");
  return normalized.startsWith("dist/adapters/next");
}

function readDistSourceFiles(packageDir) {
  const distDir = join(packageDir, "dist");
  if (!existsSync(distDir)) {
    throw new Error(`Missing dist directory: ${distDir}`);
  }
  const files = new Map();
  for (const entry of readdirSync(distDir, { recursive: true })) {
    const absPath = join(distDir, String(entry));
    if (!/\.(?:[cm]?js|d\.[cm]?ts)$/.test(absPath)) continue;
    const relPath = relative(packageDir, absPath).replaceAll("\\", "/");
    files.set(relPath, readFileSync(absPath, "utf8"));
  }
  return files;
}

function readSubpathsFromDist(packageDir) {
  const subpathsDir = join(packageDir, "dist/subpaths");
  if (!existsSync(subpathsDir)) {
    return [];
  }
  return readdirSync(subpathsDir)
    .filter((file) => file.endsWith(".js"))
    .map((file) => file.slice(0, -".js".length))
    .sort();
}

export function loadApiRegressionContext({
  packageDir = defaultPackageDir,
  baselinePath = defaultBaselinePath,
  repoRoot = defaultRepoRoot,
} = {}) {
  const baseline = JSON.parse(readFileSync(baselinePath, "utf8"));
  const snapshotAbs = resolve(repoRoot, baseline.exportsSnapshotPath);
  const stableExports = readFileSync(snapshotAbs, "utf8")
    .trim()
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  return {
    baseline,
    baselinePath,
    packageDir,
    repoRoot,
    stableExports,
  };
}

function collectContractSnapshot(packageDir) {
  const manifest = JSON.parse(
    readFileSync(join(packageDir, "package.json"), "utf8"),
  );
  const stylesCss = readFileSync(join(packageDir, "styles.css"), "utf8");
  const extractedExports = extractExportsFromDist(packageDir);
  const subpaths = readSubpathsFromDist(packageDir);
  const distFiles = readDistSourceFiles(packageDir);

  return {
    distFiles,
    extractedExports,
    manifest,
    stylesCss,
    subpaths,
  };
}

/**
 * Verifies the complete Layer 1 API, subpath, CSS-token, Next-isolation,
 * forbidden-dependency, and peer-dependency contract.
 */
export function verifyApiContract({
  packageDir = defaultPackageDir,
  baseline,
  stableExports,
  manifestOverride,
  stylesCssOverride,
  exportsOverride,
  subpathsOverride,
  distFilesOverride,
}) {
  const manifest =
    manifestOverride ??
    JSON.parse(readFileSync(join(packageDir, "package.json"), "utf8"));
  const stylesCss =
    stylesCssOverride ?? readFileSync(join(packageDir, "styles.css"), "utf8");
  const extractedExports =
    exportsOverride ?? extractExportsFromDist(packageDir);
  const subpaths = subpathsOverride ?? readSubpathsFromDist(packageDir);
  const distFiles = distFilesOverride ?? readDistSourceFiles(packageDir);

  const checks = [];
  const failures = [];

  const record = (id, ok, summary, details = undefined) => {
    checks.push({ id, ok, summary, ...(details ? { details } : {}) });
    if (!ok) {
      failures.push({ checkId: id, message: summary });
    }
  };

  // 1a. Stable exports contract checked directly against dist/index.d.ts (no union masking)
  const intentionalRemovals = new Set(
    baseline.intentionalBreakingRemovals ?? [],
  );
  const declarationExportSet = new Set(extractedExports.declarationExports);
  const missingStableExports = stableExports.filter(
    (name) => !intentionalRemovals.has(name) && !declarationExportSet.has(name),
  );
  record(
    "stable-exports",
    missingStableExports.length === 0,
    missingStableExports.length === 0
      ? `All ${stableExports.length} ${baseline.stableVersion} exports preserved in dist/index.d.ts (${declarationExportSet.size} total declarations).`
      : `Missing ${missingStableExports.length} ${baseline.stableVersion} export(s) from dist/index.d.ts: ${missingStableExports.slice(0, 10).join(", ")}${missingStableExports.length > 10 ? "…" : ""}`,
    missingStableExports.length > 0
      ? { missing: missingStableExports }
      : undefined,
  );

  // 1b. Strict runtime <-> declaration parity: every value declaration must exist
  // in dist/index.js, and every runtime export must exist in dist/index.d.ts.
  const runtimeExportSet = new Set(extractedExports.runtimeExports);
  const valueDeclarationExports =
    extractedExports.valueDeclarationExports ?? [];
  const missingRuntimeValues = valueDeclarationExports.filter(
    (name) => !runtimeExportSet.has(name),
  );
  const undeclaredRuntimeExports = extractedExports.runtimeExports.filter(
    (name) => !declarationExportSet.has(name),
  );
  const parityOk =
    missingRuntimeValues.length === 0 && undeclaredRuntimeExports.length === 0;
  record(
    "runtime-declaration-parity",
    parityOk,
    parityOk
      ? `Runtime/declaration parity verified (${runtimeExportSet.size} runtime exports match ${valueDeclarationExports.length} value declarations).`
      : `Runtime/declaration mismatch — missing from dist/index.js: [${missingRuntimeValues.slice(0, 8).join(", ")}], missing from dist/index.d.ts: [${undeclaredRuntimeExports.slice(0, 8).join(", ")}]`,
    parityOk
      ? undefined
      : {
          missingRuntimeValues,
          undeclaredRuntimeExports,
        },
  );

  // 2. Required static package.json exports
  const exportsMap = manifest.publishConfig?.exports ?? manifest.exports ?? {};
  const missingStaticExports = baseline.requiredStaticExports.filter(
    (entry) => !(entry in exportsMap),
  );
  record(
    "static-exports",
    missingStaticExports.length === 0,
    missingStaticExports.length === 0
      ? `All ${baseline.requiredStaticExports.length} required static exports present.`
      : `Missing required static export(s): ${missingStaticExports.join(", ")}`,
    missingStaticExports.length > 0
      ? { missing: missingStaticExports }
      : undefined,
  );

  // 3. Required subpath exports
  const subpathSet = new Set(subpaths);
  const missingSubpaths = baseline.requiredSubpaths.filter(
    (name) => !subpathSet.has(name),
  );
  const hasWildcardSubpath = "./*" in exportsMap;
  const subpathsMissingFromManifest = hasWildcardSubpath
    ? []
    : baseline.requiredSubpaths.filter((name) => !(`./${name}` in exportsMap));
  const subpathOk =
    missingSubpaths.length === 0 && subpathsMissingFromManifest.length === 0;
  record(
    "subpath-exports",
    subpathOk,
    subpathOk
      ? `All ${baseline.requiredSubpaths.length} required subpaths present (${subpathSet.size} total).`
      : `Subpath contract violation — missing dist subpaths: [${missingSubpaths.slice(0, 8).join(", ")}], unmapped in exports: [${subpathsMissingFromManifest.slice(0, 8).join(", ")}]`,
    subpathOk
      ? undefined
      : {
          missingDistSubpaths: missingSubpaths,
          unmappedSubpaths: subpathsMissingFromManifest,
        },
  );

  // 4. Required CSS custom properties in styles.css
  const declaredCssProperties = new Set(extractCssCustomProperties(stylesCss));
  const missingCssProperties = baseline.requiredCssCustomProperties.filter(
    (prop) => !declaredCssProperties.has(prop),
  );
  record(
    "css-custom-properties",
    missingCssProperties.length === 0,
    missingCssProperties.length === 0
      ? `All ${baseline.requiredCssCustomProperties.length} required CSS custom properties present in styles.css.`
      : `Missing ${missingCssProperties.length} CSS custom propert${missingCssProperties.length === 1 ? "y" : "ies"} in styles.css: ${missingCssProperties.slice(0, 10).join(", ")}`,
    missingCssProperties.length > 0
      ? { missing: missingCssProperties }
      : undefined,
  );

  // 5. No `next` / `next/*` import leaked in non-adapter dist files
  const nextLeaks = [];
  for (const [relPath, sourceText] of distFiles.entries()) {
    if (isAdapterRelativePath(relPath)) continue;
    for (const specifier of moduleSpecifiersFromSource(relPath, sourceText)) {
      if (isNextSpecifier(specifier)) {
        nextLeaks.push({ file: relPath, specifier });
      }
    }
  }
  record(
    "no-next-leak",
    nextLeaks.length === 0,
    nextLeaks.length === 0
      ? `Zero Next.js imports leaked outside ./adapters/next across ${distFiles.size} dist files.`
      : `Next.js import leaked into non-adapter dist file(s): ${nextLeaks.map((leak) => `${leak.file} -> "${leak.specifier}"`).join(", ")}`,
    nextLeaks.length > 0 ? { leaks: nextLeaks } : undefined,
  );

  // 6. Forbidden runtime dependencies
  const runtimeDeps = Object.keys(manifest.dependencies ?? {});
  const reintroduced = runtimeDeps.filter((dep) =>
    baseline.forbiddenDependencies.some((forbidden) =>
      forbidden.endsWith("/") ? dep.startsWith(forbidden) : dep === forbidden,
    ),
  );
  record(
    "forbidden-dependencies",
    reintroduced.length === 0,
    reintroduced.length === 0
      ? `Zero forbidden runtime dependencies (${baseline.forbiddenDependencies.join(", ")}).`
      : `Forbidden runtime dependenc${reintroduced.length === 1 ? "y" : "ies"} reintroduced: ${reintroduced.join(", ")}`,
    reintroduced.length > 0 ? { reintroduced } : undefined,
  );

  // 7. Required peer dependencies & optionality contract
  const peerProblems = [];
  const peerDeps = manifest.peerDependencies ?? {};
  const peerMeta = manifest.peerDependenciesMeta ?? {};
  for (const [peerName, spec] of Object.entries(baseline.requiredPeers)) {
    const actualRange = peerDeps[peerName];
    if (!actualRange) {
      peerProblems.push(`missing peerDependency "${peerName}"`);
      continue;
    }
    if (spec.range && actualRange !== spec.range) {
      peerProblems.push(
        `peer "${peerName}" range "${actualRange}" differs from locked "${spec.range}"`,
      );
    }
    const isOptional = peerMeta[peerName]?.optional === true;
    if (Boolean(spec.optional) !== isOptional) {
      peerProblems.push(
        `peer "${peerName}" optional=${isOptional}, expected optional=${Boolean(spec.optional)}`,
      );
    }
  }
  record(
    "required-peers",
    peerProblems.length === 0,
    peerProblems.length === 0
      ? `All ${Object.keys(baseline.requiredPeers).length} required peer contracts match (next optional=true).`
      : `Peer dependency contract violation: ${peerProblems.join("; ")}`,
    peerProblems.length > 0 ? { problems: peerProblems } : undefined,
  );

  return {
    checks,
    failures,
    ok: failures.length === 0,
  };
}

/**
 * Executes 6 planted-regression mutations against a clean baseline snapshot
 * and asserts 6/6 (100%) are caught with the expected failing check IDs.
 */
export function runApiRegressionMutations({
  packageDir = defaultPackageDir,
  baseline,
  stableExports,
  snapshot,
}) {
  const base = snapshot ?? collectContractSnapshot(packageDir);

  const baselineResult = verifyApiContract({
    baseline,
    distFilesOverride: base.distFiles,
    exportsOverride: base.extractedExports,
    manifestOverride: base.manifest,
    packageDir,
    stableExports,
    stylesCssOverride: base.stylesCss,
    subpathsOverride: base.subpaths,
  });

  if (!baselineResult.ok) {
    throw new Error(
      `Cannot run mutation self-tests on a failing baseline: ${baselineResult.failures.map((f) => f.message).join("; ")}`,
    );
  }

  const cloneManifest = () => structuredClone(base.manifest);
  const cloneDistFiles = () => new Map(base.distFiles);

  const mutations = [
    {
      description:
        "Drop Button from dist/index.js runtimeExports only (keep dist/index.d.ts intact)",
      expectedCheckIds: ["runtime-declaration-parity"],
      id: "api-drop-runtime-export",
      run() {
        return verifyApiContract({
          baseline,
          distFilesOverride: base.distFiles,
          exportsOverride: {
            declarationExports: [...base.extractedExports.declarationExports],
            runtimeExports: base.extractedExports.runtimeExports.filter(
              (name) => name !== "Button",
            ),
            valueDeclarationExports: [
              ...base.extractedExports.valueDeclarationExports,
            ],
          },
          manifestOverride: base.manifest,
          packageDir,
          stableExports,
          stylesCssOverride: base.stylesCss,
          subpathsOverride: base.subpaths,
        });
      },
    },
    {
      description:
        "Drop Button and ButtonProps from dist/index.d.ts declarationExports only (keep dist/index.js intact)",
      expectedCheckIds: ["stable-exports", "runtime-declaration-parity"],
      id: "api-drop-declaration-export",
      run() {
        const dropped = new Set(["Button", "ButtonProps"]);
        return verifyApiContract({
          baseline,
          distFilesOverride: base.distFiles,
          exportsOverride: {
            declarationExports: base.extractedExports.declarationExports.filter(
              (name) => !dropped.has(name),
            ),
            runtimeExports: [...base.extractedExports.runtimeExports],
            valueDeclarationExports:
              base.extractedExports.valueDeclarationExports.filter(
                (name) => !dropped.has(name),
              ),
          },
          manifestOverride: base.manifest,
          packageDir,
          stableExports,
          stylesCssOverride: base.stylesCss,
          subpathsOverride: base.subpaths,
        });
      },
    },
    {
      description: "Drop required static export (./adapters/next)",
      expectedCheckIds: ["static-exports"],
      id: "api-drop-static-export",
      run() {
        const mutatedManifest = cloneManifest();
        if (mutatedManifest.publishConfig?.exports) {
          delete mutatedManifest.publishConfig.exports["./adapters/next"];
        }
        if (mutatedManifest.exports) {
          delete mutatedManifest.exports["./adapters/next"];
        }
        return verifyApiContract({
          baseline,
          distFilesOverride: base.distFiles,
          exportsOverride: base.extractedExports,
          manifestOverride: mutatedManifest,
          packageDir,
          stableExports,
          stylesCssOverride: base.stylesCss,
          subpathsOverride: base.subpaths,
        });
      },
    },
    {
      description: "Strip required CSS custom property (--primary) from styles.css",
      expectedCheckIds: ["css-custom-properties"],
      id: "api-strip-css-custom-property",
      run() {
        const mutatedCss = base.stylesCss.replace(/--primary\s*:[^;]+;/g, "");
        return verifyApiContract({
          baseline,
          distFilesOverride: base.distFiles,
          exportsOverride: base.extractedExports,
          manifestOverride: base.manifest,
          packageDir,
          stableExports,
          stylesCssOverride: mutatedCss,
          subpathsOverride: base.subpaths,
        });
      },
    },
    {
      description: "Leak next/link.js import into non-adapter dist module",
      expectedCheckIds: ["no-next-leak"],
      id: "api-leak-next-import",
      run() {
        const mutatedDist = cloneDistFiles();
        mutatedDist.set(
          "dist/components/atoms/button/button.js",
          'import NextLink from "next/link.js";\nexport const Button = NextLink;\n',
        );
        return verifyApiContract({
          baseline,
          distFilesOverride: mutatedDist,
          exportsOverride: base.extractedExports,
          manifestOverride: base.manifest,
          packageDir,
          stableExports,
          stylesCssOverride: base.stylesCss,
          subpathsOverride: base.subpaths,
        });
      },
    },
    {
      description:
        "Reintroduce @radix-ui/react-dialog in dependencies and mark next peer non-optional",
      expectedCheckIds: ["forbidden-dependencies", "required-peers"],
      id: "api-forbidden-dep-and-non-optional-next",
      run() {
        const mutatedManifest = cloneManifest();
        mutatedManifest.dependencies = {
          ...(mutatedManifest.dependencies ?? {}),
          "@radix-ui/react-dialog": "^1.1.0",
        };
        mutatedManifest.peerDependenciesMeta = {
          ...(mutatedManifest.peerDependenciesMeta ?? {}),
          next: { optional: false },
        };
        return verifyApiContract({
          baseline,
          distFilesOverride: base.distFiles,
          exportsOverride: base.extractedExports,
          manifestOverride: mutatedManifest,
          packageDir,
          stableExports,
          stylesCssOverride: base.stylesCss,
          subpathsOverride: base.subpaths,
        });
      },
    },
  ];

  const cases = mutations.map((mutation) => {
    const result = mutation.run();
    const failedCheckIds = result.failures.map((failure) => failure.checkId);
    const failedCheckIdSet = new Set(failedCheckIds);
    const caught =
      !result.ok &&
      mutation.expectedCheckIds.every((expectedId) =>
        failedCheckIdSet.has(expectedId),
      );
    return {
      caught,
      description: mutation.description,
      expectedCheckIds: mutation.expectedCheckIds,
      failedCheckIds,
      id: mutation.id,
      messages: result.failures.map((failure) => failure.message),
    };
  });

  const caughtCount = cases.filter((entry) => entry.caught).length;
  const total = cases.length;

  return {
    cases,
    caught: caughtCount,
    catchRate: total === 0 ? 0 : caughtCount / total,
    ok: caughtCount === total,
    total,
  };
}

/**
 * High-level API regression verification entrypoint used by `pack:check`,
 * `verify-anti-regression.mjs`, and the CLI.
 */
export function checkApiRegression(
  packageDir = defaultPackageDir,
  {
    withMutations = true,
    baselinePath = defaultBaselinePath,
    repoRoot = defaultRepoRoot,
  } = {},
) {
  const { baseline, stableExports } = loadApiRegressionContext({
    baselinePath,
    packageDir,
    repoRoot,
  });
  const snapshot = collectContractSnapshot(packageDir);
  const contract = verifyApiContract({
    baseline,
    distFilesOverride: snapshot.distFiles,
    exportsOverride: snapshot.extractedExports,
    manifestOverride: snapshot.manifest,
    packageDir,
    stableExports,
    stylesCssOverride: snapshot.stylesCss,
    subpathsOverride: snapshot.subpaths,
  });

  let mutations = null;
  if (withMutations && contract.ok) {
    mutations = runApiRegressionMutations({
      baseline,
      packageDir,
      snapshot,
      stableExports,
    });
  }

  const ok = contract.ok && (!withMutations || Boolean(mutations?.ok));
  return {
    contract,
    mutations,
    ok,
    packageDir,
    stableVersion: baseline.stableVersion,
  };
}

function parseCliArgs(argv) {
  let packageDir = defaultPackageDir;
  let json = false;
  let withMutations = true;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--") {
      continue;
    } else if (arg === "--json") {
      json = true;
    } else if (arg === "--no-mutations") {
      withMutations = false;
    } else if (arg === "--package-dir" && argv[index + 1]) {
      packageDir = resolve(argv[index + 1]);
      index += 1;
    } else if (arg.startsWith("--package-dir=")) {
      packageDir = resolve(arg.slice("--package-dir=".length));
    } else if (arg === "--help" || arg === "-h") {
      console.log(
        "Usage: node packages/ui/scripts/check-api-regression.mjs [--package-dir <dir>] [--json] [--no-mutations]",
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return { json, packageDir, withMutations };
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const { json, packageDir, withMutations } = parseCliArgs(
    process.argv.slice(2),
  );
  const report = checkApiRegression(packageDir, { withMutations });

  if (json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    for (const check of report.contract.checks) {
      console.log(`${check.ok ? "ok  " : "FAIL"}  [api] ${check.id}: ${check.summary}`);
    }
    if (report.mutations) {
      for (const entry of report.mutations.cases) {
        console.log(
          `${entry.caught ? "ok  " : "FAIL"}  [mutation] ${entry.id}: ${entry.caught ? "CAUGHT" : "ESCAPED"} (${entry.description})`,
        );
      }
      console.log(
        `API regression mutations: ${report.mutations.caught}/${report.mutations.total} caught (${Math.round(report.mutations.catchRate * 100)}%).`,
      );
    }
  }

  if (!report.ok) {
    process.exitCode = 1;
  }
}
