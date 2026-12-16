import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";

import { PACKAGES, planComponentDocs } from "../../../scripts/agent-docs.mjs";
import { collectSubpaths, LIBRARY_SUBPATHS } from "./subpaths.ts";
import { checkApiRegression } from "./check-api-regression.mjs";
import { checkNextConsumer } from "./check-next-consumer.mjs";
import { checkViteConsumer } from "./check-vite-consumer.mjs";

const packageDirectory = resolve(import.meta.dirname, "..");
const cacheDirectory = join(homedir(), ".cache", "ui");
await mkdir(cacheDirectory, { recursive: true });
const temporaryDirectory = await mkdtemp(join(cacheDirectory, "vllnt-ui-pack-"));
const relativeSpecifierPattern =
  /(\b(?:from|import)\s*(?:\(\s*)?)(["'])(\.\.?\/[^"'?#]+)\2/g;

function run(command, arguments_, cwd = packageDirectory) {
  const result = spawnSync(command, arguments_, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
  if (result.status !== 0) {
    throw new Error(
      `${command} ${arguments_.join(" ")} failed.\n${result.stdout ?? ""}`,
    );
  }
  return result.stdout.trim();
}

function assertFile(path, field) {
  try {
    const metadata = statSync(path);
    if (!metadata.isFile()) throw new Error();
  } catch {
    throw new Error(`Packed ${field} target is missing: ${path}`);
  }
}

/** The subpaths the barrel defines, with the names each one must export. */
const expectedSubpaths = collectSubpaths(
  readFileSync(join(packageDirectory, "src/components/index.ts"), "utf8"),
  readFileSync(join(packageDirectory, "src/index.ts"), "utf8"),
).map(({ modules, name, types }) => ({
  name,
  types,
  values: modules.flatMap(({ names }) => names.map(({ exported }) => exported)),
}));

/**
 * Names of the `@vllnt/ui/<name>` subpaths in a packed package, which must be
 * exactly the subpaths the barrel defines.
 */
function packedSubpaths(packedDirectory) {
  const names = readdirSync(join(packedDirectory, "dist/subpaths"))
    .filter((file) => file.endsWith(".js"))
    .map((file) => file.slice(0, -".js".length))
    .sort();
  const expected = expectedSubpaths.map(({ name }) => name).sort();
  const missing = expected.filter((name) => !names.includes(name));
  const extra = names.filter((name) => !expected.includes(name));
  if (missing.length > 0 || extra.length > 0) {
    throw new Error(
      `Packed dist/subpaths differs from the barrel. Missing: ${missing.join(", ") || "none"}. Extra: ${extra.join(", ") || "none"}.`,
    );
  }
  return names;
}

/**
 * The prepack (scripts/agent-docs.mjs) ships an llms.txt index, docs/llms.txt,
 * a page for every exported component and an exact copy of the agent skill,
 * for agents that read node_modules/@vllnt/ui. Each component subpath in the
 * packed dist must have its page, `docs/components/<subpath>.md`.
 */
function assertAgentDocs(packedDirectory) {
  const config = PACKAGES.ui;
  const pages = planComponentDocs(packageDirectory, config);
  const library = new Set(Object.values(LIBRARY_SUBPATHS));
  const missing = [
    ...pages.map(({ path }) => path),
    ...packedSubpaths(packedDirectory)
      .filter((name) => !library.has(name))
      .map((name) => `docs/components/${name}.md`),
  ].filter((path, index, all) => all.indexOf(path) === index && !existsSync(join(packedDirectory, path)));
  if (pages.length === 0 || missing.length > 0) {
    throw new Error(
      `Packed docs/components is missing ${missing.length || "all"} component pages: ${missing
        .slice(0, 10)
        .join(", ")}.`,
    );
  }
  assertFile(join(packedDirectory, "llms.txt"), "llms.txt agent docs index");
  assertFile(join(packedDirectory, config.index), `${config.index} agent docs index`);
  for (const [from, to] of config.copies) {
    const packed = join(packedDirectory, to);
    assertFile(packed, to);
    if (
      readFileSync(packed, "utf8") !==
      readFileSync(join(packageDirectory, "../..", from), "utf8")
    ) {
      throw new Error(`Packed ${to} differs from ${from}.`);
    }
  }
}

/**
 * The tarball must carry the licence text of the code the package ports from
 * other projects, so `THIRD_PARTY_NOTICES.md` has to ship and name each one.
 */
function assertThirdPartyNotices(packedDirectory) {
  const path = join(packedDirectory, "THIRD_PARTY_NOTICES.md");
  assertFile(path, "THIRD_PARTY_NOTICES.md");
  const notices = readFileSync(path, "utf8");
  const missing = [
    "cmdk",
    "tailwindcss-animate",
    "tailwind-merge",
    "class-variance-authority",
    "Apache License",
  ].filter((name) => !notices.includes(name));
  if (missing.length > 0) {
    throw new Error(
      `Packed THIRD_PARTY_NOTICES.md does not mention: ${missing.join(", ")}.`,
    );
  }
}

function assertExportTargets(value, path, packedDirectory) {
  if (typeof value === "string") {
    if (!value.startsWith("./") || value.startsWith("./src/")) {
      throw new Error(`Packed ${path} has an invalid target: ${value}.`);
    }
    if (value.includes("*")) {
      // A subpath pattern: every subpath must have this target file.
      for (const name of packedSubpaths(packedDirectory)) {
        assertFile(join(packedDirectory, value.replaceAll("*", name)), path);
      }
      return;
    }
    assertFile(join(packedDirectory, value), path);
    return;
  }

  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`Packed ${path} must contain file targets.`);
  }

  for (const [key, target] of Object.entries(value)) {
    assertExportTargets(target, `${path}.${key}`, packedDirectory);
  }
}

function assertNoLocalProtocols(value, path = "package.json") {
  if (typeof value === "string") {
    if (value.startsWith("workspace:") || value.startsWith("./src/")) {
      throw new Error(`Packed ${path} contains a local-only target: ${value}.`);
    }
    return;
  }

  if (Array.isArray(value)) {
    value.forEach((entry, index) =>
      assertNoLocalProtocols(entry, `${path}[${index}]`),
    );
    return;
  }

  if (value && typeof value === "object") {
    for (const [key, entry] of Object.entries(value)) {
      assertNoLocalProtocols(entry, `${path}.${key}`);
    }
  }
}

async function listJavaScriptFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(
    entries.map((entry) => {
      const path = join(directory, entry.name);
      return entry.isDirectory()
        ? listJavaScriptFiles(path)
        : Promise.resolve(path.endsWith(".js") ? [path] : []);
    }),
  );

  return files.flat();
}

async function assertResolvableRelativeSpecifiers(packedDirectory) {
  const files = await listJavaScriptFiles(join(packedDirectory, "dist"));

  for (const file of files) {
    const source = readFileSync(file, "utf8");
    for (const match of source.matchAll(relativeSpecifierPattern)) {
      const specifier = match[3];
      assertFile(
        resolve(dirname(file), specifier),
        `ESM specifier ${specifier} in ${file}`,
      );
    }
  }
}

async function linkInstalledPackage(name, nodeModulesDirectory) {
  const source = await realpath(join(packageDirectory, "node_modules", name));
  const target = join(nodeModulesDirectory, ...name.split("/"));
  await mkdir(dirname(target), { recursive: true });
  await symlink(source, target, "dir");
}

async function writePackageStub(name, manifest, files, nodeModulesDirectory) {
  const directory = join(nodeModulesDirectory, ...name.split("/"));
  await mkdir(directory, { recursive: true });
  await writeFile(
    join(directory, "package.json"),
    `${JSON.stringify({ name, type: "module", ...manifest }, null, 2)}\n`,
  );
  await Promise.all(
    Object.entries(files).map(([file, source]) =>
      writeFile(join(directory, file), source),
    ),
  );
}

async function assertNodeResolution(manifest, packedDirectory) {
  const nodeModulesDirectory = join(temporaryDirectory, "node_modules");
  const packageTarget = join(nodeModulesDirectory, "@vllnt", "ui");
  await mkdir(dirname(packageTarget), { recursive: true });
  await symlink(packedDirectory, packageTarget, "dir");

  // `next` and `next-themes` are replaced by stubs below; linking the real
  // packages first would make the stub writes land inside node_modules.
  const stubbedPeers = new Set(["next", "next-themes"]);
  const optionalPeers = new Set([
    ...stubbedPeers,
    ...Object.entries(manifest.peerDependenciesMeta ?? {})
      .filter(([, metadata]) => metadata?.optional === true)
      .map(([name]) => name),
  ]);
  const installedPackages = new Set([
    ...Object.keys(manifest.dependencies ?? {}),
    ...Object.keys(manifest.peerDependencies ?? {}).filter(
      (name) => !optionalPeers.has(name),
    ),
  ]);
  await Promise.all(
    [...installedPackages].map((name) =>
      linkInstalledPackage(name, nodeModulesDirectory),
    ),
  );

  // Like the real `next`, the stub has no `exports` map: `next/link` resolves
  // only as the file `next/link.js`, so an import without `.js` fails here too.
  await writePackageStub(
    "next",
    {},
    {
      "image.js": "export default function Image() { return null; }\n",
      "link.js": "export default function Link() { return null; }\n",
      "navigation.js": [
        "export function usePathname() { return \"/\"; }",
        "export function useRouter() { return {}; }",
        "export function useSearchParams() { return new URLSearchParams(); }",
        "",
      ].join("\n"),
    },
    nodeModulesDirectory,
  );
  await writePackageStub(
    "next-themes",
    { exports: "./index.js" },
    {
      "index.js": [
        "export function ThemeProvider({ children }) { return children; }",
        "export function useTheme() { return {}; }",
        "",
      ].join("\n"),
    },
    nodeModulesDirectory,
  );

  const consumer = join(temporaryDirectory, "import-package.mjs");
  await writeFile(
    consumer,
    [
      'const entry = import.meta.resolve("@vllnt/ui");',
      'if (!entry.endsWith("/dist/index.js")) throw new Error(`Invalid root entry: ${entry}`);',
      'const preset = await import("@vllnt/ui/tailwind-preset");',
      'if (!preset.default) throw new Error("Missing tailwind preset default export.");',
      // A CommonJS config (Tailwind 3 loads tailwind.config.ts through jiti as
      // CommonJS) gets the same preset, not a module namespace around it.
      'const { createRequire } = await import("node:module");',
      'const required = createRequire(import.meta.url)("@vllnt/ui/tailwind-preset");',
      'if (JSON.stringify(required.theme) !== JSON.stringify(preset.default.theme)) throw new Error("require(\\"@vllnt/ui/tailwind-preset\\") returns a different preset than import.");',
      'if (required.plugins?.length !== preset.default.plugins.length) throw new Error("require(\\"@vllnt/ui/tailwind-preset\\") returns a preset with different plugins.");',
      'const { default: manifest } = await import("@vllnt/ui/package.json", { with: { type: "json" } });',
      'if (manifest.name !== "@vllnt/ui") throw new Error(`Invalid package.json export: ${manifest.name}`);',
      // The Next.js adapter has its own entry, not the `./*` component pattern.
      'const { NextAdapter } = await import("@vllnt/ui/adapters/next");',
      'if (typeof NextAdapter !== "function") throw new Error("@vllnt/ui/adapters/next does not export NextAdapter.");',
      'if (!import.meta.resolve("@vllnt/ui/adapters/next").endsWith("/dist/adapters/next.js")) throw new Error("@vllnt/ui/adapters/next resolves outside dist/adapters.");',
      // The stylesheets resolve through `exports` to their own files. Without
      // its entry, `./flow-diagram.css` would fall to the `./*` JS pattern.
      'for (const stylesheet of ["styles.css", "flow-diagram.css"]) {',
      "  let resolved;",
      "  try { resolved = import.meta.resolve(`@vllnt/ui/${stylesheet}`); } catch (error) { throw new Error(`@vllnt/ui/${stylesheet} does not resolve through exports: ${error.message}`); }",
      // node_modules/@vllnt/ui links to the unpacked `package/` directory.
      "  if (!resolved.endsWith(`/package/${stylesheet}`)) throw new Error(`@vllnt/ui/${stylesheet} resolves to ${resolved}, not the packed ${stylesheet}.`);",
      "}",
      // Every subpath resolves to its own entry and exports exactly the
      // barrel's values for it, as the same module instances as the root.
      `const subpaths = ${JSON.stringify(
        expectedSubpaths.map(({ name, values }) => ({ name, values })),
      )};`,
      'const root = await import("@vllnt/ui");',
      "for (const { name, values } of subpaths) {",
      "  const resolved = import.meta.resolve(`@vllnt/ui/${name}`);",
      "  if (!resolved.endsWith(`/dist/subpaths/${name}.js`)) throw new Error(`Invalid subpath entry: ${resolved}`);",
      "  const subpath = await import(`@vllnt/ui/${name}`);",
      '  const keys = Object.keys(subpath).sort().join(", ");',
      '  const expected = [...values].sort().join(", ");',
      "  if (keys !== expected) throw new Error(`@vllnt/ui/${name} exports [${keys}], expected [${expected}].`);",
      "  for (const key of values) {",
      "    if (root[key] !== subpath[key]) throw new Error(`@vllnt/ui/${name} exports ${key}, which differs from the root export.`);",
      "  }",
      "}",
      "",
    ].join("\n"),
  );
  // Dependencies import their own CSS (for example @xyflow/react), which a
  // bundler handles and Node does not, so the check loads `.css` as empty.
  await writeFile(
    join(temporaryDirectory, "css-hooks.mjs"),
    [
      "export async function load(url, context, nextLoad) {",
      '  if (url.endsWith(".css")) return { format: "module", shortCircuit: true, source: "" };',
      "  return nextLoad(url, context);",
      "}",
      "",
    ].join("\n"),
  );
  await writeFile(
    join(temporaryDirectory, "register-css-hooks.mjs"),
    'import { register } from "node:module";\nregister("./css-hooks.mjs", import.meta.url);\n',
  );
  run(
    process.execPath,
    ["--import", "./register-css-hooks.mjs", consumer],
    temporaryDirectory,
  );
  await assertTailwindConfigBuilds();
}

/** The class selectors that start a line of Tailwind's CLI output. */
function classesIn(stylesheet) {
  return new Set(
    stylesheet
      .split("\n")
      .map((line) => /^\s*\.((?:\\.|[\w-])+)/.exec(line)?.[1])
      .filter((name) => name !== undefined),
  );
}

/**
 * The setup in the README, run through Tailwind 3's own CLI: a config that loads
 * the preset and spreads the preset's `content` next to the app's own paths. The
 * output CSS has the preset's colours, the app's own class and a class only a
 * packed component uses (`border-warning/40`, from the Banner). The two files
 * the preset excludes list class names as data, so the check also builds them
 * alone and expects some of their classes to be missing from the output. Two
 * config styles: the README's `tailwind.config.ts` (an `import`), and a
 * CommonJS config (`require`), which fails with ERR_PACKAGE_PATH_NOT_EXPORTED
 * when the preset has no `require` condition.
 */
async function assertTailwindConfigBuilds() {
  const spread = '  content: ["./app/**/*.tsx", ...uiPreset.content],';
  const configs = {
    "tailwind.config.cjs": [
      'const uiPreset = require("@vllnt/ui/tailwind-preset");',
      "",
      "module.exports = {",
      spread,
      "  presets: [uiPreset],",
      "};",
      "",
    ],
    "tailwind.config.ts": [
      'import uiPreset from "@vllnt/ui/tailwind-preset";',
      "",
      "export default {",
      spread,
      "  presets: [uiPreset],",
      "};",
      "",
    ],
    // The files the preset excludes, scanned alone: what leaking would add.
    "tailwind.excluded.config.cjs": [
      'const uiPreset = require("@vllnt/ui/tailwind-preset");',
      "",
      "module.exports = {",
      "  content: uiPreset.content",
      '    .filter((glob) => glob.startsWith("!"))',
      "    .map((glob) => glob.slice(1)),",
      "  presets: [uiPreset],",
      "};",
      "",
    ],
  };
  await writeFile(
    join(temporaryDirectory, "input.css"),
    "@tailwind utilities;\n",
  );
  await mkdir(join(temporaryDirectory, "app"), { recursive: true });
  await writeFile(
    join(temporaryDirectory, "app", "page.tsx"),
    'export default () => <p className="p-7">App</p>;\n',
  );

  const stylesheets = {};
  for (const [config, lines] of Object.entries(configs)) {
    await writeFile(join(temporaryDirectory, config), lines.join("\n"));
    run(
      process.execPath,
      [
        join(temporaryDirectory, "node_modules", "tailwindcss", "lib", "cli.js"),
        "--config",
        config,
        "--input",
        "input.css",
        "--output",
        `${config}.css`,
      ],
      temporaryDirectory,
    );
    stylesheets[config] = readFileSync(
      join(temporaryDirectory, `${config}.css`),
      "utf8",
    );
  }

  for (const config of ["tailwind.config.cjs", "tailwind.config.ts"]) {
    const lines = stylesheets[config].split("\n");
    if (!stylesheets[config].includes("oklch(var(--primary)")) {
      throw new Error(
        `The Tailwind CLI output for ${config} has no class that reads the preset's primary colour; the preset or the content glob did not load.`,
      );
    }
    for (const [rule, source] of [
      [".p-7 {", "the app's own file"],
      [".border-warning\\/40 {", "the packed Banner"],
    ]) {
      if (!lines.includes(rule)) {
        throw new Error(
          `The Tailwind CLI output for ${config} has no ${rule.slice(0, -2)} rule from ${source}; spreading uiPreset.content into content did not scan it.`,
        );
      }
    }
  }

  // Scanning the two data files would add classes no component uses. Some of
  // them must be missing from the output, or the preset scans the files (or
  // its exclusion paths match nothing, so the files add nothing here either).
  const output = classesIn(stylesheets["tailwind.config.cjs"]);
  const leakable = [
    ...classesIn(stylesheets["tailwind.excluded.config.cjs"]),
  ].filter((name) => !output.has(name));
  if (leakable.length === 0) {
    throw new Error(
      "Every class that tailwind-animate.js and the tailwind-merge config would add is in the Tailwind CLI output for tailwind.config.cjs (or they add none). The preset's content must scan the components and leave out those two files.",
    );
  }

  // `FlowDiagram` gets the @xyflow/react stylesheet from flow-diagram.css:
  // the build drops the component's own import of it from dist. styles.css
  // must not load it, since every app loads styles.css up front.
  for (const [stylesheet, wantsFlowStyles] of [
    ["styles.css", false],
    ["flow-diagram.css", true],
  ]) {
    const name = stylesheet.replace(/\.css$/, "");
    await writeFile(
      join(temporaryDirectory, `${name}-input.css`),
      `@import "@vllnt/ui/${stylesheet}";\n`,
    );
    run(
      process.execPath,
      [
        join(temporaryDirectory, "node_modules", "tailwindcss", "lib", "cli.js"),
        "--config",
        "tailwind.config.cjs",
        "--input",
        `${name}-input.css`,
        "--output",
        `${name}-output.css`,
      ],
      temporaryDirectory,
    );
    const output = readFileSync(
      join(temporaryDirectory, `${name}-output.css`),
      "utf8",
    );
    // Whole line: the components name `.react-flow__*` classes in Tailwind
    // variants, but only the @xyflow/react stylesheet has this rule on a line.
    const hasFlowStyles = output.split("\n").includes(".react-flow__pane {");
    if (hasFlowStyles !== wantsFlowStyles) {
      throw new Error(
        wantsFlowStyles
          ? `The Tailwind CLI output for @vllnt/ui/${stylesheet} has no @xyflow/react rule (.react-flow__pane), so FlowDiagram would render unstyled.`
          : `The Tailwind CLI output for @vllnt/ui/${stylesheet} has the @xyflow/react rules (.react-flow__pane); they belong in @vllnt/ui/flow-diagram.css only.`,
      );
    }
  }
}

/**
 * Bundles a consumer of the plain exports from the packed subpaths and checks
 * that no `tailwind-merge` or `class-variance-authority` code reaches the
 * bundle. `Separator` and `ToggleGroup` consumers are the controls: they must
 * bring those packages, so the check can fail. Runs after
 * `assertNodeResolution`, which links the dependencies.
 */
async function assertTailwindMergeFree() {
  const { build } = await import("esbuild");
  const bundledInputs = async (contents) => {
    const result = await build({
      absWorkingDir: temporaryDirectory,
      bundle: true,
      external: ["react", "react-dom", "react/jsx-runtime"],
      format: "esm",
      logLevel: "silent",
      metafile: true,
      platform: "browser",
      stdin: { contents, resolveDir: temporaryDirectory },
      write: false,
    });
    return Object.values(result.metafile.outputs).flatMap((output) =>
      Object.entries(output.inputs)
        .filter(([, input]) => input.bytesInOutput > 0)
        .map(([path]) => path),
    );
  };
  const plain = await bundledInputs(
    [
      'export { PlainSeparator } from "@vllnt/ui/separator";',
      'export { UnstyledButton } from "@vllnt/ui/button";',
      'export { cx } from "@vllnt/ui/utils";',
      'export { UnstyledToggleGroup, UnstyledToggleGroupItem } from "@vllnt/ui/toggle-group";',
    ].join("\n"),
  );
  const forbidden = ["tailwind-merge", "class-variance-authority"];
  const leaked = plain.filter((path) =>
    forbidden.some((name) => path.includes(`/${name}/`)),
  );
  if (leaked.length > 0) {
    throw new Error(
      `The plain exports bundle tailwind-merge or class-variance-authority: ${leaked.join(", ")}`,
    );
  }
  const expected = ["plain-separator.js", "unstyled-toggle-group.js"];
  const missing = expected.filter(
    (file) => !plain.some((path) => path.endsWith(file)),
  );
  if (missing.length > 0) {
    throw new Error(
      `The plain bundle is missing ${missing.join(", ")}: ${plain.join(", ")}`,
    );
  }
  const controls = [
    ["Separator", "separator", ["tailwind-merge"]],
    ["ToggleGroup", "toggle-group", ["tailwind-merge"]],
  ];
  const absent = await Promise.all(
    controls.map(async ([name, subpath, packages]) => {
      const control = await bundledInputs(
        `export { ${name} } from "@vllnt/ui/${subpath}";`,
      );
      return packages
        .filter((pkg) => !control.some((path) => path.includes(`/${pkg}/`)))
        .map((pkg) => `${name} lacks ${pkg}`);
    }),
  );
  if (absent.flat().length > 0) {
    throw new Error(`Control bundles: ${absent.flat().join("; ")}.`);
  }
}

/**
 * Type-checks an ES module consumer that imports, by name, every value and
 * type the barrel defines for every subpath, under the two module resolutions
 * consumers use.
 */
async function assertSubpathTypes(packedDirectory) {
  const nodeModulesDirectory = join(temporaryDirectory, "node_modules");
  await Promise.all(
    ["@types/react", "@types/react-dom"].map((name) =>
      linkInstalledPackage(name, nodeModulesDirectory),
    ),
  );
  packedSubpaths(packedDirectory);
  const values = [];
  const lines = expectedSubpaths.map(
    ({ name, types, values: names }, index) => {
      const imports = [
        ...names.map((value) => {
          values.push(`s${index}_${value}`);
          return `${value} as s${index}_${value}`;
        }),
        ...types.map((type) => `type ${type} as s${index}_${type}`),
      ];
      return `import { ${imports.join(", ")} } from "@vllnt/ui/${name}";`;
    },
  );
  lines.push(
    'import type { ButtonProps } from "@vllnt/ui/button";',
    'const props: ButtonProps = { variant: "outline" };',
    `export const checked = [props, ${values.join(", ")}];`,
    "",
  );
  await writeFile(join(temporaryDirectory, "consumer.ts"), lines.join("\n"));
  // Check the consumer as an ES module, the only form the exports support.
  await writeFile(
    join(temporaryDirectory, "package.json"),
    '{ "private": true, "type": "module" }\n',
  );

  const tsc = join(packageDirectory, "node_modules/typescript/bin/tsc");
  for (const [module, moduleResolution] of [
    ["nodenext", "nodenext"],
    ["esnext", "bundler"],
  ]) {
    run(
      process.execPath,
      [
        tsc,
        "--noEmit",
        "--strict",
        "--skipLibCheck",
        "--jsx",
        "react-jsx",
        "--module",
        module,
        "--moduleResolution",
        moduleResolution,
        "--target",
        "es2022",
        "--types",
        "react",
        "consumer.ts",
      ],
      temporaryDirectory,
    );
  }
}

/**
 * Lints the tarball the way a consumer's tools read it. publint checks the
 * manifest and the files it points at, strictly, so a warning fails too. attw
 * (Are the types wrong) checks that each JavaScript entry resolves to types and
 * code. The package is ESM only on purpose, so attw runs with the esm-only
 * profile, which skips the node10 and node16-from-CJS resolutions. A CSS entry
 * has no code or types for attw to resolve, so it is left out of attw's list.
 */
function lintPackedTarball(tarballPath, manifest) {
  run("pnpm", ["exec", "publint", "run", tarballPath, "--strict"]);
  const cssEntrypoints = Object.keys(manifest.exports).filter((entrypoint) =>
    entrypoint.endsWith(".css"),
  );
  run("pnpm", [
    "exec",
    "attw",
    tarballPath,
    "--profile",
    "esm-only",
    "--no-definitely-typed",
    "--exclude-entrypoints",
    ...cssEntrypoints,
  ]);
}

try {
  const output = run("pnpm", [
    "pack",
    "--pack-destination",
    temporaryDirectory,
  ]);
  const tarball = output.split("\n").at(-1);
  if (!tarball?.endsWith(".tgz")) {
    throw new Error(`Could not identify packed tarball from: ${output}`);
  }

  const tarballPath = resolve(packageDirectory, tarball);
  run("tar", ["-xzf", tarballPath, "-C", temporaryDirectory]);
  const packedDirectory = join(temporaryDirectory, "package");
  const manifest = JSON.parse(
    await readFile(join(packedDirectory, "package.json"), "utf8"),
  );

  lintPackedTarball(tarballPath, manifest);
  assertNoLocalProtocols(manifest);
  assertAgentDocs(packedDirectory);
  assertThirdPartyNotices(packedDirectory);

  for (const field of ["main", "module", "types"]) {
    const target = manifest[field];
    if (typeof target !== "string" || !target.startsWith("./dist/")) {
      throw new Error(`Packed ${field} must target dist; received ${target}.`);
    }
    assertFile(join(packedDirectory, target), field);
  }

  assertExportTargets(manifest.exports, "exports", packedDirectory);

  const rootImport = manifest.exports?.["."]?.import;
  const preset = manifest.exports?.["./tailwind-preset"];
  if (rootImport !== "./dist/index.js") {
    throw new Error(`Packed root import target is invalid: ${rootImport}.`);
  }
  if (preset?.import?.default !== "./dist/tailwind-preset.js") {
    throw new Error(
      `Packed tailwind preset import target is invalid: ${JSON.stringify(preset?.import)}.`,
    );
  }
  if (preset?.require?.default !== "./dist/tailwind-preset.cjs") {
    throw new Error(
      `Packed tailwind preset require target is invalid: ${JSON.stringify(preset?.require)}.`,
    );
  }

  const apiRegression = checkApiRegression(packedDirectory, {
    withMutations: true,
  });
  if (!apiRegression.ok) {
    const contractMessages = apiRegression.contract.failures.map(
      (f) => f.message,
    );
    const escapedMutations = (apiRegression.mutations?.cases ?? [])
      .filter((entry) => !entry.caught)
      .map((entry) => entry.id);
    const parts = [];
    if (contractMessages.length > 0) {
      parts.push(`contract failures: ${contractMessages.join("; ")}`);
    }
    if (escapedMutations.length > 0) {
      parts.push(`escaped mutations: ${escapedMutations.join(", ")}`);
    }
    throw new Error(
      `Packed package failed Layer 1 API regression checks (${parts.join(" | ") || "unknown failure"})`,
    );
  }
  await assertResolvableRelativeSpecifiers(packedDirectory);
  await checkViteConsumer(tarballPath, manifest);
  await checkViteConsumer(tarballPath, manifest, { autoInstallPeers: false });
  const coreOutput = run("pnpm", ["pack", "--pack-destination", temporaryDirectory],
    resolve(packageDirectory, "../ui-core"));
  const coreTarball = coreOutput.split("\n").at(-1);
  if (!coreTarball?.endsWith(".tgz")) {
    throw new Error(`Could not identify packed core tarball from: ${coreOutput}`);
  }
  await checkViteConsumer(tarballPath, manifest, {
    coreTarballPath: resolve(packageDirectory, "../ui-core", coreTarball),
  });
  await checkNextConsumer(tarballPath, manifest, {
    withMutations: true,
    withUpgrade: false,
  });
  await assertNodeResolution(manifest, packedDirectory);
  await assertTailwindMergeFree();
  await assertSubpathTypes(packedDirectory);

  console.log(
    `Packed web package passes publint and attw (esm-only), resolves every export, internal ESM specifier, root entry, tailwind preset and subpath (runtime and types) from published files, and the plain exports bundle without tailwind-merge or class-variance-authority (${manifest.version}).`,
  );
} finally {
  await rm(temporaryDirectory, { force: true, recursive: true });
}
