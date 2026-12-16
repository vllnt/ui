import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { type Page, type TestInfo } from "@playwright/test";
import tailwindcss, { type Config } from "tailwindcss";
import ts from "typescript";
import { build } from "vite";

import { dependencyName } from "../lib/item-dependencies";
import {
  linkDependencies,
  unpackPublishedPackage,
} from "../scripts/registry-published-package";
import {
  UI_CANARY_DEPENDENCY,
  UI_PACKAGE,
} from "../scripts/registry-ui-exports";

const WORKSPACE_UI = fileURLToPath(
  new URL("../../../packages/ui/", import.meta.url),
);
const DESCRIPTORS = new URL("../public/r/", import.meta.url);
const CONSUMER_PATH = "/registry-consumer-fixture";

type Descriptor = {
  version: string;
  dependencies: string[];
  devDependencies?: string[];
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
  const dependency = descriptor.dependencies.find(
    (entry) => dependencyName(entry) === UI_PACKAGE,
  );
  if (dependency !== UI_PACKAGE && dependency !== UI_CANARY_DEPENDENCY) {
    throw new Error(`Item "${item}" must declare a ${UI_PACKAGE} dependency.`);
  }

  const directory = testInfo.outputPath("registry-consumer", item);
  try {
    const isCanary = dependency === UI_CANARY_DEPENDENCY;
    const packageRoot = isCanary
      ? WORKSPACE_UI
      : resolve(directory, "node_modules", UI_PACKAGE);
    const packageDependencies = isCanary
      ? []
      : await unpackPublishedPackage(packageRoot, descriptor.version);
    linkDependencies(directory, [
      ...packageDependencies,
      ...descriptor.dependencies.map(dependencyName),
      ...(descriptor.devDependencies ?? []).map(dependencyName),
      "react",
      "react-dom",
      "@types/react",
      "@types/react-dom",
    ]);
    return await bundleConsumer(
      directory,
      packageRoot,
      descriptor,
      entry,
      checkTypes,
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

async function bundleConsumer(
  directory: string,
  packageRoot: string,
  descriptor: Descriptor,
  entrySource: string,
  checkTypes: boolean,
) {
  const { default: uiPreset } = (await import(
    pathToFileURL(resolve(packageRoot, "dist/tailwind-preset.js")).href
  )) as { default: Config };
  const entry = resolve(directory, "src/registry-consumer.tsx");
  const components = resolve(directory, "src/components/ui");
  await mkdir(components, { recursive: true });
  await writeFile(entry, entrySource);

  // The CLI installs registry:component files side by side in its UI directory.
  const sources = [entry];
  for (const file of descriptor.files) {
    const filename = resolve(components, basename(file.path));
    if (sources.includes(filename)) {
      throw new Error(`Two registry files install as ${basename(filename)}`);
    }
    await writeFile(filename, file.content);
    sources.push(filename);
  }

  if (checkTypes) {
    const styleTypes = resolve(directory, "styles.d.ts");
    await writeFile(styleTypes, 'declare module "@vllnt/ui/styles.css";\n');
    typeCheckConsumer(directory, packageRoot, [...sources, styleTypes]);
  }

  const result = await build({
    configFile: false,
    // Vite leaves these references intact when bundling in library mode.
    define: {
      "process.env": "{}",
      "process.env.NODE_ENV": JSON.stringify("production"),
    },
    root: directory,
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
    css: {
      postcss: {
        plugins: [
          tailwindcss({
            presets: [uiPreset],
            content: [
              resolve(packageRoot, "dist/**/*.js"),
              ...sources,
            ],
          }),
        ],
      },
    },
    build: {
      lib: {
        entry,
        name: "RegistryConsumer",
        fileName: "registry-consumer",
        formats: ["iife"],
      },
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

function typeCheckConsumer(
  directory: string,
  packageRoot: string,
  sources: string[],
) {
  const program = ts.createProgram(sources, {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    jsx: ts.JsxEmit.ReactJSX,
    strict: true,
    skipLibCheck: true,
    noEmit: true,
    noUncheckedSideEffectImports: true,
    paths: { [UI_PACKAGE]: [resolve(packageRoot, "dist/index.d.ts")] },
    typeRoots: [resolve(directory, "node_modules/@types")],
    types: ["react"],
  });
  const diagnostics = ts.getPreEmitDiagnostics(program);
  if (diagnostics.length) {
    throw new Error(
      ts.formatDiagnostics(diagnostics, {
        getCanonicalFileName: (file) => file,
        getCurrentDirectory: () => directory,
        getNewLine: () => "\n",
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
