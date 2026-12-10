export type ApiRegressionBaseline = {
  exportsSnapshotPath: string;
  forbiddenDependencies: string[];
  intentionalBreakingRemovals: string[];
  requiredCssCustomProperties: string[];
  requiredPeers: Record<string, { optional: boolean; range: string }>;
  requiredStaticExports: string[];
  requiredSubpaths: string[];
  schemaVersion: number;
  stableVersion: string;
};

export type ExtractedExports = {
  declarationExports: string[];
  runtimeExports: string[];
  valueDeclarationExports: string[];
};

export type ApiContractCheck = {
  details?: Record<string, unknown>;
  id: string;
  ok: boolean;
  summary: string;
};

export type ApiContractFailure = {
  checkId: string;
  message: string;
};

export type ApiContractResult = {
  checks: ApiContractCheck[];
  failures: ApiContractFailure[];
  ok: boolean;
};

export type ApiMutationCase = {
  caught: boolean;
  description: string;
  expectedCheckIds: string[];
  failedCheckIds: string[];
  id: string;
  messages: string[];
};

export type ApiMutationSummary = {
  cases: ApiMutationCase[];
  catchRate: number;
  caught: number;
  ok: boolean;
  total: number;
};

export type PackageManifest = {
  dependencies?: Record<string, string>;
  exports?: Record<string, unknown>;
  peerDependencies?: Record<string, string>;
  peerDependenciesMeta?: Record<string, { optional?: boolean }>;
  publishConfig?: {
    exports?: Record<string, unknown>;
  };
};

export function extractCssCustomProperties(cssText: string): string[];

export function extractExportsFromDist(packageDir: string): ExtractedExports;

export function loadApiRegressionContext(options?: {
  baselinePath?: string;
  packageDir?: string;
  repoRoot?: string;
}): {
  baseline: ApiRegressionBaseline;
  baselinePath: string;
  packageDir: string;
  repoRoot: string;
  stableExports: string[];
};

export function verifyApiContract(options: {
  baseline: ApiRegressionBaseline;
  distFilesOverride?: ReadonlyMap<string, string>;
  exportsOverride?: ExtractedExports;
  manifestOverride?: PackageManifest;
  packageDir?: string;
  stableExports: readonly string[];
  stylesCssOverride?: string;
  subpathsOverride?: readonly string[];
}): ApiContractResult;

export function runApiRegressionMutations(options: {
  baseline: ApiRegressionBaseline;
  packageDir?: string;
  snapshot?: {
    distFiles: ReadonlyMap<string, string>;
    extractedExports: ExtractedExports;
    manifest: PackageManifest;
    stylesCss: string;
    subpaths: readonly string[];
  };
  stableExports: readonly string[];
}): ApiMutationSummary;

export function checkApiRegression(
  packageDir?: string,
  options?: {
    baselinePath?: string;
    repoRoot?: string;
    withMutations?: boolean;
  },
): {
  contract: ApiContractResult;
  mutations: ApiMutationSummary | null;
  ok: boolean;
  packageDir: string;
  stableVersion: string;
};
