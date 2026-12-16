import { readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

import { build } from "esbuild";
import { defineConfig } from "tsup";

import * as buttonRecipeBindings from "./src/components/atoms/button/button.recipe";

const outputDirectory = resolve(import.meta.dirname, "dist");
const relativeSpecifierPattern =
  /(\b(?:from|import)\s*(?:\(\s*)?)(["'])(\.\.?\/[^"'?#]+)\2/g;
/**
 * Bare deep imports of a dependency or peer, mapped to the full file path Node
 * ESM needs. `next` has no `exports` map, so `next/link` resolves only as
 * `next/link.js`; the Pages Router loads this package through Node on the
 * server.
 */
const dependencyDeepSpecifiers = new Map([
  ["next/image", "next/image.js"],
  ["next/link", "next/link.js"],
  ["next/navigation", "next/navigation.js"],
  [
    "react-syntax-highlighter/dist/esm/prism-light",
    "react-syntax-highlighter/dist/esm/prism-light.js",
  ],
  [
    "react-syntax-highlighter/dist/esm/styles/prism",
    "react-syntax-highlighter/dist/esm/styles/prism/index.js",
  ],
  [
    "react-syntax-highlighter/dist/esm/styles/prism/one-dark",
    "react-syntax-highlighter/dist/esm/styles/prism/one-dark.js",
  ],
  [
    "react-syntax-highlighter/dist/esm/styles/prism/one-light",
    "react-syntax-highlighter/dist/esm/styles/prism/one-light.js",
  ],
]);

// One file per Prism grammar, imported by src/lib/code-highlighter.ts.
const prismLanguagePrefix =
  "react-syntax-highlighter/dist/esm/languages/prism/";

function resolveDependencyDeepSpecifier(specifier: string): string | undefined {
  return specifier.startsWith(prismLanguagePrefix) && !specifier.endsWith(".js")
    ? `${specifier}.js`
    : dependencyDeepSpecifiers.get(specifier);
}

const stylesheetImportPattern = /^import\s*(["'])([^"']+\.css)\1;?[ \t]*\r?\n/gm;
const shippedStylesheetPattern = /^@import\s+["']([^"']+\.css)["']/gm;

const buttonRecipeImport =
  /^import\s*\{[^}]*\}\s*from\s*"\.\/button\.recipe";\r?\n/m;
const buttonRecipeReference = new RegExp(
  `\\b(${Object.keys(buttonRecipeBindings).join("|")})\\b`,
  "g",
);

/**
 * The stylesheets the package's own CSS files load with `@import`. Node ESM
 * cannot load a `.css` file, which breaks the Pages Router (it loads this
 * package through Node on the server), so the build drops these imports from
 * the components in dist and the stylesheets ship in those CSS files instead
 * (`flow-diagram.css` for FlowDiagram). Any other `.css` import left in dist
 * fails `check:dist-imports`.
 */
async function readShippedStylesheets(): Promise<Set<string>> {
  const files = await Promise.all(
    ["styles.css", "flow-diagram.css"].map((file) =>
      readFile(resolve(import.meta.dirname, file), "utf8"),
    ),
  );
  return new Set(
    files.flatMap((css) =>
      [...css.matchAll(shippedStylesheetPattern)].flatMap(([, specifier]) =>
        specifier === undefined ? [] : [specifier],
      ),
    ),
  );
}

async function listJavaScriptFiles(directory: string): Promise<string[]> {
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

async function makeEsmSpecifiersResolvable(): Promise<void> {
  const files = await listJavaScriptFiles(outputDirectory);
  const outputFiles = new Set(files.map((file) => resolve(file)));
  const shippedStylesheets = await readShippedStylesheets();

  await Promise.all(
    files.map(async (file) => {
      const source = await readFile(file, "utf8");
      const rewritten = source
        .replace(
          stylesheetImportPattern,
          (match: string, _quote: string, specifier: string) =>
            shippedStylesheets.has(specifier) ? "" : match,
        )
        .replace(
          relativeSpecifierPattern,
          (match, prefix: string, quote: string, specifier: string) => {
            const target = resolve(dirname(file), specifier);
            let resolvedSpecifier: string | undefined;

            if (outputFiles.has(`${target}.js`)) {
              resolvedSpecifier = `${specifier}.js`;
            } else if (outputFiles.has(join(target, "index.js"))) {
              resolvedSpecifier = `${specifier.replace(/\/$/, "")}/index.js`;
            }

            return resolvedSpecifier
              ? `${prefix}${quote}${resolvedSpecifier}${quote}`
              : match;
          },
        )
        .replace(
          /(\b(?:from|import)\s*(?:\(\s*)?)(["'])([^"']+)\2/g,
          (match, prefix: string, quote: string, specifier: string) => {
            const resolvableSpecifier =
              resolveDependencyDeepSpecifier(specifier);
            return resolvableSpecifier
              ? `${prefix}${quote}${resolvableSpecifier}${quote}`
              : match;
          },
        );

      if (rewritten !== source) await writeFile(file, rewritten);
    }),
  );
}

export default defineConfig({
  entry: [
    "src/index.ts",
    "src/tailwind-preset.ts",
    "src/**/*.{ts,tsx}",
    "!src/**/*.test.*",
    "!src/**/*.test-d.*",
    "!src/**/*.visual.*",
    "!src/**/*.stories.*",
    "!src/**/__tests__/**",
    // Test and Storybook support modules; nothing in the public entries imports them.
    "!src/test-setup.ts",
    "!src/components/templates/canvas-shell/canvas-foundation-demo.tsx",
    // Component definitions and their format type feed scripts/generate-definitions.ts
    // at dev time; nothing ships them, and they import the @vllnt/ui-core devDependency.
    "!src/**/*.definition.ts",
    "!src/lib/component-definition.ts",
    "!src/adapters/ai-sdk.ts",
    "!src/adapters/ai-sdk/**",
    "!src/components/atoms/button/button.recipe.ts",
  ],
  esbuildPlugins: [
    {
      name: "inline-button-recipe",
      setup(build) {
        // A separate Button recipe adds bytes to shared chunks at their caps.
        // Substituting every recipe would duplicate Badge's config and rebuild
        // Heading's size map on each render, so bake only Button's values in.
        build.onLoad(
          { filter: /[/\\]atoms[/\\]button[/\\]button\.tsx$/ },
          async ({ path }) => {
            const source = await readFile(path, "utf8");
            const component = source.replace(buttonRecipeImport, "");
            if (component === source) {
              throw new Error("Expected Button to import its style recipe.");
            }
            return {
              contents: component.replace(
                buttonRecipeReference,
                (_match, name: keyof typeof buttonRecipeBindings) =>
                  JSON.stringify(buttonRecipeBindings[name]),
              ),
              loader: "tsx",
            };
          },
        );
      },
    },
  ],
  format: ["esm"],
  dts: {
    entry: [
      "src/index.ts",
      "src/tailwind-preset.ts",
      "src/adapters/ai-sdk.ts",
      "src/adapters/next.tsx",
    ],
  },
  bundle: false,
  outDir: "dist",
  clean: true,
  target: "es2020",
  tsconfig: "tsconfig.build.json",
  async onSuccess() {
    await makeEsmSpecifiersResolvable();
    // The adapter reuses the core reducer through its public entry. Bundle that
    // entry only here so the existing core devDependency stays out of web installs.
    await build({
      bundle: true,
      entryPoints: ["src/adapters/ai-sdk.ts"],
      format: "esm",
      outfile: join(outputDirectory, "adapters/ai-sdk.js"),
      target: "es2020",
    });
  },
});
