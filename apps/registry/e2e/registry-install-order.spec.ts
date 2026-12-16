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
const env = {
  ...process.env,
  SHADCN_TELEMETRY_DISABLED: "1",
  npm_config_audit: "false",
  npm_config_fund: "false",
  npm_config_include: "dev",
};
type PackageManager = "npm" | "pnpm";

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

async function initializeConsumer(
  cwd: string,
  manager: PackageManager,
  uiVersion?: string,
) {
  const manifest = {
    ...packageJson,
    dependencies: {
      ...packageJson.dependencies,
      ...(uiVersion ? { "@vllnt/ui": uiVersion } : {}),
    },
  };
  await Promise.all([
    writeFile(join(cwd, "package.json"), JSON.stringify(manifest)),
    writeFile(join(cwd, "components.json"), JSON.stringify(componentsJson)),
    writeFile(join(cwd, "tsconfig.json"), JSON.stringify(tsconfig)),
    writeFile(join(cwd, "tailwind.config.cjs"), "module.exports = {};"),
    writeFile(join(cwd, "styles.css"), "@tailwind utilities;"),
  ]);
  if (manager === "pnpm") {
    await writeFile(
      join(cwd, "pnpm-workspace.yaml"),
      "minimumReleaseAgeExclude:\n  - '@vllnt/*'\n",
    );
  }
}

async function addItem(cwd: string, item: string, baseURL?: string) {
  const url = new URL(`/r/${item}.json`, baseURL).href;
  const { stdout, stderr } = await exec(
    process.execPath,
    [shadcn, "add", "--yes", url],
    { cwd, env, timeout: 45_000 },
  );
  const files: string[] = [];
  for await (const file of glob(`components/**/${item}.tsx`, { cwd })) {
    files.push(file);
  }
  expect(files).toHaveLength(1);
  return `${stdout}\n${stderr}`;
}

async function readVersion(manifest: string | URL) {
  const content = await readFile(manifest, "utf8");
  return packageVersion.parse(JSON.parse(content)).version;
}

function typecheck(cwd: string) {
  return spawnSync(
    process.execPath,
    [join(cwd, "node_modules/typescript/lib/tsc.js"), "--noEmit"],
    { cwd, encoding: "utf8", timeout: 15_000 },
  );
}

const registryManifest = z.object({
  items: z.array(
    z.object({
      dependencies: z.array(z.string()).optional(),
      name: z.string(),
    }),
  ),
  version: z.string(),
});

test("adding Callout preserves the @vllnt/ui version installed by Blog Card", async ({
  baseURL,
}) => {
  test.setTimeout(120_000);
  const cwd = await mkdtemp(join(tmpdir(), "vllnt-registry-install-"));
  try {
    await initializeConsumer(cwd, "pnpm");
    const versions: string[] = [];
    for (const item of ["blog-card", "callout"]) {
      await addItem(cwd, item, baseURL);
      versions.push(
        await readVersion(join(cwd, "node_modules/@vllnt/ui/package.json")),
      );
      const types = typecheck(cwd);
      expect(
        types.status,
        types.error?.message ??
          `TypeScript after installing ${item}\n${types.stdout}${types.stderr}`,
      ).toBe(0);
    }

    const manifest = registryManifest.parse(
      JSON.parse(
        await readFile(new URL("../registry.json", import.meta.url), "utf8"),
      ),
    );
    const blogCard = manifest.items.find((entry) => entry.name === "blog-card");
    const expectsCanary =
      blogCard?.dependencies?.includes("@vllnt/ui@canary") ?? false;

    if (expectsCanary) {
      expect(versions[0]).toMatch(/-canary\./);
    } else {
      expect(versions[0]).toBe(manifest.version);
    }
    expect(versions[1]).toBe(versions[0]);
  } finally {
    await rm(cwd, { force: true, recursive: true });
  }
});

const managers: readonly PackageManager[] = ["npm", "pnpm"];
for (const manager of managers) {
  test(`Separator prints a working upgrade command for an older ${manager} app`, async ({
    baseURL,
  }) => {
    test.setTimeout(120_000);
    const cwd = await mkdtemp(join(tmpdir(), "vllnt-registry-install-"));
    try {
      await initializeConsumer(cwd, manager, "0.3.0");
      const options = { cwd, env, timeout: 45_000 };
      await exec(manager, ["install"], options);
      const output = await addItem(cwd, "separator", baseURL);
      const floor = await readVersion(new URL("../registry.json", import.meta.url));
      const upgrade = [
        manager === "npm" ? "install" : "add",
        `@vllnt/ui@^${floor}`,
      ];
      expect(output).toContain(`Requires @vllnt/ui ${floor} or newer.`);
      expect(output).toContain([manager, ...upgrade].join(" "));

      const before = typecheck(cwd);
      expect(before.stdout).toContain("TS2459");
      expect(before.stdout).toContain("Slot");

      await exec(manager, upgrade, options);
      const after = typecheck(cwd);
      expect(
        after.status,
        after.error?.message ?? `${after.stdout}${after.stderr}`,
      ).toBe(0);
    } finally {
      await rm(cwd, { force: true, recursive: true });
    }
  });
}
