import { execFile, spawnSync } from "node:child_process";
import { glob, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import { expect, test } from "@playwright/test";
import { z } from "zod";

const exec = promisify(execFile);
const shadcn = fileURLToPath(
  new URL("../node_modules/shadcn/dist/index.js", import.meta.url),
);
const packageVersion = z.object({ version: z.string() });

const packageJson = {
  private: true,
  dependencies: {
    react: "^19.3.1",
    "react-dom": "^19.3.1",
    tailwindcss: "^3.4.19",
  },
  devDependencies: { "@types/react": "^19.3.0", typescript: "~6.0.3" },
};

const componentsJson = {
  style: "default",
  rsc: true,
  tsx: true,
  tailwind: {
    config: "tailwind.config.cjs",
    css: "styles.css",
    baseColor: "neutral",
    cssVariables: true,
  },
  aliases: { components: "@/components", utils: "@/lib/utils" },
};

const tsconfig = {
  compilerOptions: {
    jsx: "react-jsx",
    module: "esnext",
    moduleResolution: "bundler",
    strict: true,
    skipLibCheck: true,
    paths: { "@/*": ["./*"] },
  },
};

test("adding Callout preserves the canary installed by Blog Card", async ({
  baseURL,
}) => {
  test.setTimeout(120_000);
  const cwd = await mkdtemp(join(tmpdir(), "vllnt-registry-install-"));
  try {
    await Promise.all([
      writeFile(join(cwd, "package.json"), JSON.stringify(packageJson)),
      writeFile(join(cwd, "components.json"), JSON.stringify(componentsJson)),
      writeFile(join(cwd, "tsconfig.json"), JSON.stringify(tsconfig)),
      writeFile(join(cwd, "tailwind.config.cjs"), "module.exports = {};"),
      writeFile(join(cwd, "styles.css"), "@tailwind utilities;"),
      writeFile(
        join(cwd, "pnpm-workspace.yaml"),
        "minimumReleaseAgeExclude:\n  - '@vllnt/*'\n",
      ),
    ]);

    const env = { ...process.env, SHADCN_TELEMETRY_DISABLED: "1" };
    const versions: string[] = [];
    for (const item of ["blog-card", "callout"]) {
      const url = new URL(`/r/${item}.json`, baseURL).href;
      await exec(process.execPath, [shadcn, "add", "--yes", url], {
        cwd,
        env,
        timeout: 45_000,
      });
      const files: string[] = [];
      for await (const file of glob(`components/**/${item}.tsx`, { cwd })) {
        files.push(file);
      }
      expect(files).toHaveLength(1);
      const manifest = await readFile(
        join(cwd, "node_modules/@vllnt/ui/package.json"),
        "utf8",
      );
      versions.push(packageVersion.parse(JSON.parse(manifest)).version);
      const types = spawnSync("pnpm", ["exec", "tsc", "--noEmit"], {
        cwd,
        encoding: "utf8",
        timeout: 15_000,
      });
      expect(
        types.status,
        types.error?.message ?? `TypeScript after installing ${item}\n${types.stdout}${types.stderr}`,
      ).toBe(0);
    }

    expect(versions[0]).toMatch(/-canary\./);
    expect(versions[1]).toBe(versions[0]);
  } finally {
    await rm(cwd, { force: true, recursive: true });
  }
});
