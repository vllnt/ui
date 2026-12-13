import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, describe, expect, it } from "vitest";

const packageDirectory = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const fixtures: string[] = [];

afterEach(() => {
  fixtures.splice(0).forEach((directory) => {
    rmSync(directory, { force: true, recursive: true });
  });
});

function checkFixture(files: Readonly<Record<string, string>>) {
  const directory = mkdtempSync(join(tmpdir(), "dist-imports-"));
  fixtures.push(directory);
  const contents = {
    "dist/adapters/next.d.ts": "export declare const NextAdapter: unknown;",
    "dist/adapters/next.js": 'import "next/link.js";',
    "dist/components/button.js": "export const Button = () => null;",
    "dist/index.d.ts": "export declare const Button: unknown;",
    "dist/index.js": 'export { Button } from "./components/button.js";',
    "dist/subpaths/button.js":
      'export { Button } from "../components/button.js";',
    "dist/tailwind-preset.cjs": "module.exports = {};",
    "flow-diagram.css": "",
    "styles.css": "",
    ...files,
  };
  Object.entries(contents).forEach(([file, source]) => {
    mkdirSync(dirname(join(directory, file)), { recursive: true });
    writeFileSync(join(directory, file), source);
  });
  writeFileSync(
    join(directory, "package.json"),
    JSON.stringify({
      files: ["dist", "flow-diagram.css", "styles.css", "themes"],
      name: "@vllnt/ui",
      peerDependencies: {
        "@ai-sdk/react": "4.0.196",
        ai: "7.1.1",
        next: ">=15",
        "next-themes": ">=0.4",
      },
      publishConfig: {
        exports: {
          ".": { import: "./dist/index.js", types: "./dist/index.d.ts" },
          "./*": {
            import: "./dist/subpaths/*.js",
            types: "./dist/subpaths/*.d.ts",
          },
          "./adapters/ai-sdk": {
            import: "./dist/adapters/ai-sdk.js",
            types: "./dist/adapters/ai-sdk.d.ts",
          },
          "./adapters/next": {
            import: "./dist/adapters/next.js",
            types: "./dist/adapters/next.d.ts",
          },
          "./styles.css": "./styles.css",
          "./tailwind-preset": {
            require: { default: "./dist/tailwind-preset.cjs" },
          },
        },
      },
      type: "module",
    }),
  );
  mkdirSync(join(directory, "scripts/renderers"), { recursive: true });
  const scripts = [
    "scripts/check-dist-imports.mjs",
    "scripts/renderers/css-imports.mjs",
    "scripts/renderers/module-edges.mjs",
  ];
  scripts.forEach((file) => {
    copyFileSync(join(packageDirectory, file), join(directory, file));
  });
  symlinkSync(
    join(packageDirectory, "node_modules"),
    join(directory, "node_modules"),
    "dir",
  );
  const result = spawnSync(
    process.execPath,
    [join(directory, "scripts/check-dist-imports.mjs")],
    { encoding: "utf8" },
  );
  return { output: result.stdout + result.stderr, status: result.status };
}

describe("the published dist Next.js boundary", () => {
  it("allows Next.js in the adapter's exclusive graph", () => {
    expect(
      checkFixture({
        "dist/adapters/next-helper.js": 'import "next/navigation.js";',
        "dist/adapters/next.js": 'export * from "./next-helper.js";',
      }).status,
    ).toBe(0);
  });

  it.each([
    'import "next/link.js";',
    'import Link from "next/link.js";',
    'export { default } from "next/link.js";',
    'export * from "next/link.js";',
    'const lazy = () => import("next/link.js");',
    'const link = require("next/link.js");',
    'import "next";',
  ])("rejects a component dependency: %s", (source) => {
    const result = checkFixture({ "dist/components/button.js": source });
    expect(result.status).toBe(1);
    expect(result.output).toContain("dist/components/button.js:");
    expect(result.output).toContain('"next');
    expect(result.output).toContain("src/lib/ui-adapter.tsx");
  });

  it("rejects the adapter when another entry re-exports it", () => {
    const result = checkFixture({
      "dist/index.js": 'export * from "./adapters/next.js";',
    });
    expect(result.status).toBe(1);
    expect(result.output).toContain('dist/adapters/next.js: "next/link.js"');
  });

  it.each([
    "./adapters/next.js?x=1",
    "./adapters/next.js#x",
    "./adapters/%6eext.js",
  ])("fails closed on the unsupported relative specifier %s", (specifier) => {
    const result = checkFixture({
      "dist/index.js": `export * from "${specifier}";`,
    });
    expect(result.status).toBe(1);
    expect(result.output).toContain(`dist/index.js: "${specifier}"`);
    expect(result.output).toContain("unsupported specifier form, fails closed");
  });

  it("checks declarations reached through triple-slash path references", () => {
    const result = checkFixture({
      "dist/index.d.ts": '/// <reference path="leaf.d.ts" />',
      "dist/leaf.d.ts": 'export type { NextPage } from "next";',
    });
    expect(result.status).toBe(1);
    expect(result.output).toContain('dist/leaf.d.ts: "next"');
    expect(result.output).toContain("src/lib/ui-adapter.tsx");
  });

  it("allows clean declarations reached through triple-slash path references", () => {
    const result = checkFixture({
      "dist/index.d.ts": '/// <reference path="leaf.d.ts" />',
      "dist/leaf.d.ts": "export declare const Leaf: unknown;",
    });
    expect(result.status).toBe(0);
  });

  it("follows shared chunks and cycles", () => {
    const result = checkFixture({
      "dist/adapters/next.js": 'export * from "../chunk.js";',
      "dist/chunk.js":
        'import "./components/button.js"; import "next/navigation.js";',
      "dist/components/button.js": 'export * from "../chunk.js";',
    });
    expect(result.status).toBe(1);
    expect(result.output).toContain('dist/chunk.js: "next/navigation.js"');
  });

  it("checks wildcard exports that the root does not reach", () => {
    const result = checkFixture({
      "dist/subpaths/other.js": 'import "next/link.js";',
    });
    expect(result.status).toBe(1);
    expect(result.output).toContain("dist/subpaths/other.js:");
  });

  it("checks nested CommonJS export conditions", () => {
    const result = checkFixture({
      "dist/tailwind-preset.cjs": 'require("next");',
    });
    expect(result.status).toBe(1);
    expect(result.output).toContain('dist/tailwind-preset.cjs: "next"');
  });

  it("follows extensionless CommonJS imports", () => {
    const result = checkFixture({
      "dist/chunk.js": 'require("next");',
      "dist/tailwind-preset.cjs": 'require("./chunk");',
    });
    expect(result.status).toBe(1);
    expect(result.output).toContain('dist/chunk.js: "next"');
  });

  it("checks declaration import assignments", () => {
    const result = checkFixture({
      "dist/index.d.ts": 'import Next = require("next"); export { Next };',
    });
    expect(result.status).toBe(1);
    expect(result.output).toContain('dist/index.d.ts: "next"');
  });

  it("checks declaration imports", () => {
    const result = checkFixture({
      "dist/index.d.ts": 'export type Link = import("next/link.js").default;',
    });
    expect(result.status).toBe(1);
    expect(result.output).toContain("dist/index.d.ts:");
  });

  it.each([".d.ts", ".d.mts", ".d.cts"])(
    "follows an extensionless declaration import to %s",
    (extension) => {
      const file = `dist/review-next-types${extension}`;
      const result = checkFixture({
        "dist/index.d.ts":
          'export { ReviewNextPage } from "./review-next-types";',
        [file]: 'export type { NextPage as ReviewNextPage } from "next";',
      });
      expect(result.status).toBe(1);
      expect(result.output).toContain(`${file}: "next"`);
      expect(result.output).toContain("src/lib/ui-adapter.tsx");
    },
  );

  it.each([".d.ts", ".d.mts", ".d.cts"])(
    "follows a declaration directory import to index%s",
    (extension) => {
      const file = `dist/review-next-types/index${extension}`;
      const result = checkFixture({
        "dist/index.d.ts":
          'export { ReviewNextPage } from "./review-next-types";',
        [file]: 'export type { NextPage as ReviewNextPage } from "next";',
      });
      expect(result.status).toBe(1);
      expect(result.output).toContain(`${file}: "next"`);
      expect(result.output).toContain("src/lib/ui-adapter.tsx");
    },
  );

  it.each([".js", ".mjs", ".cjs"])(
    "follows a runtime directory import to index%s",
    (extension) => {
      const file = `dist/review-next-runtime/index${extension}`;
      const result = checkFixture({
        "dist/tailwind-preset.cjs": 'require("./review-next-runtime");',
        [file]: 'require("next");',
      });
      expect(result.status).toBe(1);
      expect(result.output).toContain(`${file}: "next"`);
    },
  );

  it("fails closed on a declaration directory index beside a matching file", () => {
    const result = checkFixture({
      "dist/choice.d.ts": "export declare const Choice: unknown;",
      "dist/choice/index.d.ts":
        'export type { NextPage as Choice } from "next";',
      "dist/index.d.ts": 'export { Choice } from "./choice";',
    });
    expect(result.status).toBe(1);
    expect(result.output).toContain('dist/choice/index.d.ts: "next"');
  });

  it("fails closed on an appended declaration extension for an explicit JavaScript path", () => {
    const result = checkFixture({
      "dist/choice.d.ts": "export declare const Choice: unknown;",
      "dist/choice.js.d.ts": 'export type { NextPage as Choice } from "next";',
      "dist/index.d.ts": 'export { Choice } from "./choice.js";',
    });
    expect(result.status).toBe(1);
    expect(result.output).toContain('dist/choice.js.d.ts: "next"');
  });

  it.each([
    [".js", ".d.ts"],
    [".mjs", ".d.mts"],
    [".cjs", ".d.cts"],
  ])(
    "checks %s declaration mappings to %s beside a runtime file",
    (runtime, declaration) => {
      const file = `dist/choice${declaration}`;
      const result = checkFixture({
        [`dist/choice${runtime}`]: "export const Choice = undefined;",
        "dist/index.d.ts": `export { Choice } from "./choice${runtime}";`,
        [file]: 'export type { NextPage as Choice } from "next";',
      });
      expect(result.status).toBe(1);
      expect(result.output).toContain(`${file}: "next"`);
    },
  );

  it("checks a CommonJS directory index beside a safe mjs file", () => {
    const result = checkFixture({
      "dist/choice.mjs": "export const Choice = undefined;",
      "dist/choice/index.js": 'require("next");',
      "dist/tailwind-preset.cjs": 'require("./choice");',
    });
    expect(result.status).toBe(1);
    expect(result.output).toContain('dist/choice/index.js: "next"');
  });

  it("checks a declaration directory index beside a safe d.mts file", () => {
    const result = checkFixture({
      "dist/choice.d.mts": "export declare const Choice: unknown;",
      "dist/choice/index.d.ts":
        'export type { NextPage as Choice } from "next";',
      "dist/index.d.ts": 'export { Choice } from "./choice";',
    });
    expect(result.status).toBe(1);
    expect(result.output).toContain('dist/choice/index.d.ts: "next"');
  });

  it.each([".d.ts", ".d.mts", ".d.cts", ".js", ".mjs", ".cjs"])(
    "expands a dotted stem to a file with extension %s",
    (extension) => {
      const file = `dist/choice.types${extension}`;
      const result = checkFixture({
        "dist/index.d.ts": 'export { Choice } from "./choice.types";',
        [file]: 'export { NextPage as Choice } from "next";',
      });
      expect(result.status).toBe(1);
      expect(result.output).toContain(`${file}: "next"`);
    },
  );

  it.each([".d.ts", ".d.mts", ".d.cts", ".js", ".mjs", ".cjs"])(
    "expands a dotted stem to a directory index with extension %s",
    (extension) => {
      const file = `dist/choice.types/index${extension}`;
      const result = checkFixture({
        "dist/index.d.ts": 'export { Choice } from "./choice.types";',
        [file]: 'export { NextPage as Choice } from "next";',
      });
      expect(result.status).toBe(1);
      expect(result.output).toContain(`${file}: "next"`);
    },
  );

  it("follows package self-references to the adapter", () => {
    expect(
      checkFixture({
        "dist/index.js": 'export * from "@vllnt/ui/adapters/next";',
      }).status,
    ).toBe(1);
  });

  it("ignores import examples, lookalike package names and unreachable files", () => {
    expect(
      checkFixture({
        "dist/components/button.js": [
          '// import "next/link.js";',
          "const example = 'import \"next/link.js\";';",
          'import "next-themes";',
        ].join("\n"),
        "dist/orphan.js": 'import "next/link.js";',
      }).status,
    ).toBe(0);
  });

  it("preserves the adapter's Node ESM extension check", () => {
    const result = checkFixture({
      "dist/adapters/next.js": 'import "next/link";',
    });
    expect(result.status).toBe(1);
    expect(result.output).toContain("has no .js extension");
  });
});

describe("the published dist AI SDK boundary", () => {
  it("allows SDK and core agent declarations in the adapter's exclusive graph", () => {
    const result = checkFixture({
      "dist/adapters/ai-sdk.d.ts": [
        'export type { UseChatHelpers } from "@ai-sdk/react";',
        'export type { UIMessage } from "ai";',
        'export type { AgentUiEvent } from "@vllnt/ui-core/agent";',
      ].join("\n"),
    });
    expect(result.status).toBe(0);
  });

  it.each([
    "ai",
    "@ai-sdk/react",
    "@vllnt/ui-core/agent",
    "three",
    "@react-three/fiber",
  ])("rejects %s in a component declaration graph", (specifier) => {
    const result = checkFixture({
      "dist/shared.d.ts": `export type Leak = typeof import("${specifier}");`,
      "dist/subpaths/button.d.ts": 'export * from "../shared.js";',
    });
    expect(result.status).toBe(1);
    expect(result.output).toContain(
      `dist/shared.d.ts: "${specifier}" is reachable from a package export other than ./adapters/ai-sdk.`,
    );
  });

  it("rejects a runtime re-export of the SDK adapter", () => {
    const result = checkFixture({
      "dist/adapters/ai-sdk.js": "export const Adapter = {};",
      "dist/index.js": 'export * from "@vllnt/ui/adapters/ai-sdk";',
    });
    expect(result.status).toBe(1);
    expect(result.output).toContain(
      'dist/adapters/ai-sdk.js: "./adapters/ai-sdk"',
    );
  });
});

describe("the published dist renderer boundary", () => {
  it.each(["import", "require"])("rejects a computed %s", (loader) => {
    const file = "dist/index.js";
    const result = checkFixture({
      [file]: `export const load = (name) => ${loader}(name);`,
    });
    expect(result.status).toBe(1);
    expect(result.output).toContain(
      `${file}: "<computed name>" is an unresolvable import edge`,
    );
  });

  it.each([
    ["styles.css", '@IMPORT "vue/styles.css";'],
    ["styles.css", '@IMPORT URL("vue/styles.css");'],
    ["styles.css", "@IMPORT url(vue/styles.css) screen;"],
    ["themes/extra.css", '@IMPORT "vue/styles.css";'],
    ["dist/nested/extra.css", '@IMPORT "vue/styles.css";'],
  ])("rejects a framework CSS dependency in %s with %s", (file, source) => {
    const result = checkFixture({ [file]: source });
    expect(result.status).toBe(1);
    expect(result.output).toContain(
      `./${file}: "vue/styles.css" reaches a non-React web renderer`,
    );
  });
});
