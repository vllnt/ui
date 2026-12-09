import { readFile, rm } from "node:fs/promises";
import { basename, dirname, isAbsolute, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { type Page, type TestInfo } from "@playwright/test";
import tailwindcss, { type Config } from "tailwindcss";
import ts from "typescript";
import { build } from "vite";

import {
  linkDependencies,
  unpackPublishedPackage,
} from "../scripts/registry-published-package";
import {
  publishedVersion,
  UI_CANARY_RANGE,
  UI_PACKAGE,
} from "../scripts/registry-ui-exports";

const WORKSPACE_UI = fileURLToPath(
  new URL("../../../packages/ui/", import.meta.url),
);
const DESCRIPTORS = new URL("../public/r/", import.meta.url);
const CONSUMER_PATH = "/registry-consumer-fixture";

type Descriptor = {
  dependencies: string[];
  files: { content: string; path: string }[];
};

export async function buildConsumer(
  item: string,
  entry: string,
  testInfo: TestInfo,
  { checkTypes = false }: { checkTypes?: boolean } = {},
) {
  const descriptor = JSON.parse(
    await readFile(new URL(`${item}.json`, DESCRIPTORS), "utf8"),
  ) as Descriptor;
  const range = descriptor.dependencies
    .find((entry) => entry.startsWith(`${UI_PACKAGE}@`))
    ?.slice(UI_PACKAGE.length + 1);
  if (!range) {
    throw new Error(`Item "${item}" must declare a ${UI_PACKAGE} dependency.`);
  }

  if (range === UI_CANARY_RANGE) {
    return bundleConsumer(WORKSPACE_UI, descriptor, entry, checkTypes);
  }

  const directory = testInfo.outputPath("registry-consumer", item);
  try {
    const packageRoot = resolve(directory, "node_modules", UI_PACKAGE);
    const dependencies = await unpackPublishedPackage(
      packageRoot,
      publishedVersion(range),
    );
    linkDependencies(directory, dependencies);
    return await bundleConsumer(packageRoot, descriptor, entry, checkTypes);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

async function bundleConsumer(
  packageRoot: string,
  descriptor: Descriptor,
  entrySource: string,
  checkTypes: boolean,
) {
  const { default: uiPreset } = (await import(
    pathToFileURL(resolve(packageRoot, "dist/tailwind-preset.js")).href
  )) as { default: Config };
  const entry = resolve(WORKSPACE_UI, "src/registry-consumer.tsx");
  const sources = new Map([[entry, entrySource]]);
  for (const file of descriptor.files) {
    const filename = resolve(
      WORKSPACE_UI,
      "src/components/ui",
      basename(file.path),
    );
    if (sources.has(filename)) {
      throw new Error(`Two registry files install as ${basename(filename)}`);
    }
    sources.set(filename, file.content);
  }

  if (checkTypes) typeCheckConsumer(packageRoot, sources);

  // The CLI installs these registry:component files side by side in its UI directory.
  // Tailwind scans their contents and the app entry without writing any files.
  const result = await build({
    configFile: false,
    // Vite leaves these references intact when bundling in library mode.
    define: {
      "process.env": "{}",
      "process.env.NODE_ENV": JSON.stringify("production"),
    },
    root: WORKSPACE_UI,
    resolve: {
      alias: [
        {
          find: /^@vllnt\/ui$/,
          replacement: resolve(packageRoot, "dist/index.js"),
        },
        {
          find: "@vllnt/ui/styles.css",
          replacement: resolve(packageRoot, "styles.css"),
        },
      ],
    },
    logLevel: "error",
    oxc: { jsx: { runtime: "automatic" } },
    plugins: [
      {
        name: "registry-consumer-files",
        resolveId(id, importer) {
          const path = isAbsolute(id)
            ? id
            : importer && id.startsWith(".")
              ? resolve(dirname(importer), id)
              : undefined;
          if (!path) return;
          return [path, `${path}.ts`, `${path}.tsx`].find((file) =>
            sources.has(file),
          );
        },
        load(id) {
          return sources.get(id);
        },
      },
    ],
    css: {
      postcss: {
        plugins: [
          tailwindcss({
            presets: [uiPreset],
            content: [
              resolve(packageRoot, "dist/**/*.js"),
              ...[...sources].map(([path, raw]) => ({
                raw,
                extension: path.endsWith(".tsx") ? "tsx" : "ts",
              })),
            ],
          }),
        ],
      },
    },
    build: {
      lib: { entry, name: "RegistryConsumer", formats: ["iife"] },
      write: false,
    },
  });
  const bundle = Array.isArray(result) ? result[0] : result;
  if (!bundle || !("output" in bundle)) {
    throw new Error("Expected a consumer bundle");
  }
  const script = bundle.output.find((file) => file.type === "chunk");
  const style = bundle.output.find(
    (file) => file.type === "asset" && file.fileName.endsWith(".css"),
  );
  if (!script || !style || style.type !== "asset") {
    throw new Error("Expected consumer JavaScript and CSS");
  }
  return { script: script.code, style: Buffer.from(style.source).toString() };
}

function typeCheckConsumer(packageRoot: string, sources: Map<string, string>) {
  const options: ts.CompilerOptions = {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    jsx: ts.JsxEmit.ReactJSX,
    strict: true,
    skipLibCheck: true,
    noEmit: true,
    paths: { [UI_PACKAGE]: [resolve(packageRoot, "dist/index.d.ts")] },
    types: ["react"],
  };
  const host = ts.createCompilerHost(options);
  const virtualDirectories = new Set(
    [...sources.keys()].flatMap((file) => [
      dirname(file),
      dirname(dirname(file)),
    ]),
  );
  const program = ts.createProgram([...sources.keys()], options, {
    ...host,
    directoryExists: (path) =>
      virtualDirectories.has(path) || ts.sys.directoryExists(path),
    fileExists: (path) => sources.has(path) || host.fileExists(path),
    getSourceFile(path, target, onError, createNew) {
      const code = sources.get(path);
      return code === undefined
        ? host.getSourceFile(path, target, onError, createNew)
        : ts.createSourceFile(path, code, target, true);
    },
  });
  const diagnostics = ts.getPreEmitDiagnostics(program);
  if (diagnostics.length) {
    throw new Error(
      ts.formatDiagnostics(diagnostics, {
        getCanonicalFileName: host.getCanonicalFileName,
        getCurrentDirectory: host.getCurrentDirectory,
        getNewLine: host.getNewLine,
      }),
    );
  }
}

export async function mountConsumer(
  page: Page,
  consumer: Awaited<ReturnType<typeof buildConsumer>>,
) {
  await page.route(
    CONSUMER_PATH,
    (route) =>
      route.fulfill({
        contentType: "text/html",
        body: '<!doctype html><html lang="en"><body><div id="root"></div></body></html>',
      }),
    { times: 1 },
  );
  await page.goto(CONSUMER_PATH);
  await page.addStyleTag({ content: consumer.style });
  await page.addScriptTag({ content: consumer.script });
}
