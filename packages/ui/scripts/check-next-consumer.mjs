#!/usr/bin/env node
/**
 * Layer 2 — Real-Browser Next.js 16 Consumer + Axe WCAG 2.2 AA + Planted Mutations.
 *
 * Installs the packed `@vllnt/ui` tarball into an isolated Next.js 16 App Router
 * fixture outside the workspace, runs `tsc --noEmit` and `next build`, serves the
 * production bundle via `next start`, and audits it in real Chromium across
 * 4 viewport x theme combinations (1280x800 & 375x812 x light & dark) with
 * `axe-core` (WCAG 2.2 AA) plus interactive component flows and 2 planted-regression
 * mutation self-tests.
 *
 * With `--with-upgrade` (used by `verify-anti-regression.mjs --mode=full`), also
 * runs an empirical `0.4.0 -> packed` upgrade check following `MIGRATION.md`.
 *
 * Usage:
 *   node packages/ui/scripts/check-next-consumer.mjs [--tarball <path>] [--no-mutations] [--with-upgrade] [--json]
 */

import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import {
  cp,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { createServer } from "node:net";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const packageDirectory = resolve(import.meta.dirname, "..");
const repoRoot = resolve(packageDirectory, "../..");
const axeScriptPath = join(
  packageDirectory,
  "node_modules/axe-core/axe.min.js",
);

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

const VIEWPORT_THEME_MATRIX = [
  { height: 800, name: "desktop-light", theme: "light", width: 1280 },
  { height: 800, name: "desktop-dark", theme: "dark", width: 1280 },
  { height: 812, name: "mobile-light", theme: "light", width: 375 },
  { height: 812, name: "mobile-dark", theme: "dark", width: 375 },
];

const PINNED_PACKAGES = [
  "next",
  "react",
  "react-dom",
  "next-themes",
  "tailwindcss",
  "postcss",
  "autoprefixer",
  "typescript",
  "@types/react",
  "@types/react-dom",
  "@types/node",
];

function cacheBuildRoot() {
  return join(homedir(), ".cache", "ui", "anti-regression-build");
}

function buildSubprocessEnv(extra = {}) {
  const env = { ...process.env, ...extra };
  delete env.NODE_PATH;
  env.NEXT_TELEMETRY_DISABLED = "1";
  env.NODE_OPTIONS = "--max-old-space-size=2048";
  env.PLAYWRIGHT_SKIP_BROWSER_GC = "1";
  return env;
}

function runSync(command, args, cwd, { quiet = false } = {}) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    env: buildSubprocessEnv(),
    stdio: quiet ? ["ignore", "pipe", "pipe"] : "inherit",
    timeout: 240_000,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    const details = quiet
      ? `\n${result.stdout ?? ""}\n${result.stderr ?? ""}`
      : "";
    throw new Error(
      `${command} ${args.join(" ")} failed (exit ${result.status}).${details}`,
    );
  }
  return result.stdout ?? "";
}

function resolveWorkspacePackageVersion(name) {
  const candidates = [
    join(packageDirectory, "node_modules", name, "package.json"),
    join(repoRoot, "apps/registry/node_modules", name, "package.json"),
    join(repoRoot, "node_modules", name, "package.json"),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return JSON.parse(readFileSync(candidate, "utf8")).version;
    }
  }
  throw new Error(
    `Could not resolve installed workspace version for "${name}".`,
  );
}

async function getFreePort() {
  return await new Promise((resolvePort, reject) => {
    const server = createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      server.close((error) => (error ? reject(error) : resolvePort(port)));
    });
  });
}

async function startNextServer(consumerDir, port) {
  const nextBin = join(consumerDir, "node_modules/.bin/next");
  let output = "";
  const child = spawn(nextBin, ["start", "-H", "127.0.0.1", "-p", String(port)], {
    cwd: consumerDir,
    env: buildSubprocessEnv({ PORT: String(port) }),
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (chunk) => {
    output += chunk.toString();
  });
  child.stderr.on("data", (chunk) => {
    output += chunk.toString();
  });

  const url = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 45_000;

  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(
        `next start exited early with code ${child.exitCode}.\n${output}`,
      );
    }
    try {
      const response = await fetch(url);
      if (response.ok) {
        return {
          stop: async () => {
            if (child.exitCode !== null) return;
            child.kill("SIGTERM");
            await new Promise((done) => {
              const timer = setTimeout(() => {
                if (child.exitCode === null) child.kill("SIGKILL");
                done();
              }, 5000);
              child.once("exit", () => {
                clearTimeout(timer);
                done();
              });
            });
          },
          url,
        };
      }
    } catch {
      // Server still booting.
    }
    await new Promise((done) => setTimeout(done, 250));
  }

  child.kill("SIGKILL");
  throw new Error(`Timed out waiting for next start on ${url}.\n${output}`);
}

async function ensureChromium() {
  const { chromium } = await import("playwright");
  if (!existsSync(chromium.executablePath())) {
    runSync(
      "pnpm",
      ["exec", "playwright", "install", "--no-shell", "chromium"],
      packageDirectory,
    );
  }
  return chromium;
}

/**
 * Injects local `axe-core` into `page` and runs a WCAG 2.2 AA audit.
 */
export async function runAxeAudit(page) {
  if (!existsSync(axeScriptPath)) {
    throw new Error(`Missing axe-core bundle at ${axeScriptPath}`);
  }
  const hasAxe = await page.evaluate(() => typeof window.axe?.run === "function");
  if (!hasAxe) {
    await page.addScriptTag({ path: axeScriptPath });
  }
  const results = await page.evaluate(async (tags) => {
    return await window.axe.run(document, {
      runOnly: { type: "tag", values: tags },
    });
  }, AXE_TAGS);

  const violations = (results.violations ?? []).map((violation) => ({
    description: violation.description,
    help: violation.help,
    id: violation.id,
    impact: violation.impact,
    nodes: violation.nodes.map((node) => ({
      failureSummary: node.failureSummary,
      html: node.html,
      target: node.target,
    })),
  }));

  return {
    ok: violations.length === 0,
    passesCount: results.passes?.length ?? 0,
    violations,
  };
}

/**
 * Verifies FlowDiagram's `@vllnt/ui/flow-diagram.css` stylesheet is active by
 * asserting `.react-flow__pane` has computed `position === "absolute"`,
 * `zIndex === "1"`, and `touchAction === "none"` (matching `@xyflow/react`'s
 * own stylesheet-loaded invariant, since `position: absolute` alone is also
 * set inline by React Flow's containerStyle).
 */
export async function assertFlowDiagramStyled(page) {
  const pane = page.locator(".react-flow__pane").first();
  await pane.waitFor({ state: "attached", timeout: 15_000 });
  const computed = await pane.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      position: style.position,
      touchAction: style.touchAction,
      width: element.getBoundingClientRect().width,
      zIndex: style.zIndex,
    };
  });
  assert.equal(
    computed.position,
    "absolute",
    `Expected .react-flow__pane computed position to be "absolute", got "${computed.position}".`,
  );
  assert.equal(
    computed.zIndex,
    "1",
    `Expected .react-flow__pane computed z-index to be "1" (from @vllnt/ui/flow-diagram.css), got "${computed.zIndex}".`,
  );
  assert.equal(
    computed.touchAction,
    "none",
    `Expected .react-flow__pane computed touch-action to be "none" (from @vllnt/ui/flow-diagram.css), got "${computed.touchAction}".`,
  );
  return computed;
}

async function openThemedPage(browser, { url, width, height, theme }) {
  const context = await browser.newContext({
    colorScheme: theme,
    viewport: { height, width },
  });
  await context.addInitScript((targetTheme) => {
    window.localStorage.setItem("theme", targetTheme);
  }, theme);
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];

  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => {
    pageErrors.push(error.message);
  });
  page.on("requestfailed", (request) => {
    failedRequests.push(
      `${request.method()} ${request.url()} (${request.failure()?.errorText ?? "failed"})`,
    );
  });
  page.on("response", (response) => {
    if (response.status() >= 400) {
      failedRequests.push(`${response.status()} ${response.url()}`);
    }
  });

  await page.goto(url, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Next.js 16 Consumer Showcase" }).waitFor();
  await page.locator(".react-flow__pane").first().waitFor({ state: "attached", timeout: 15_000 });

  // Wait for next-themes class synchronization.
  await page.waitForFunction(
    (expectedDark) =>
      document.documentElement.classList.contains("dark") === expectedDark,
    theme === "dark",
    { timeout: 10_000 },
  );

  return {
    consoleErrors,
    context,
    failedRequests,
    page,
    pageErrors,
  };
}

async function runInteractiveChecks(browser, url) {
  const session = await openThemedPage(browser, {
    height: 800,
    theme: "light",
    url,
    width: 1280,
  });
  const { consoleErrors, context, failedRequests, page, pageErrors } = session;

  try {
    // 1. Button state update
    await page.getByRole("button", { name: "Increment counter (0)" }).click();
    await page.getByRole("button", { name: "Increment counter (1)" }).waitFor();
    assert.equal(
      await page.getByTestId("counter-value").textContent(),
      "1",
      "Button click should update counter state to 1.",
    );

    // 2. Tabs switch
    await page.getByRole("tab", { name: "Details" }).click();
    await page
      .getByText("Details panel active after interactive tab switch.")
      .waitFor({ state: "visible" });

    // 3. Dialog open + Escape close
    await page.getByRole("button", { name: "Open dialog" }).click();
    const dialog = page.getByRole("dialog", { name: "Consumer dialog" });
    await dialog.waitFor({ state: "visible" });
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden", timeout: 10_000 });

    // 4. Toast render
    await page.getByRole("button", { name: "Show toast" }).click();
    await page
      .getByText("Anti-regression notification")
      .waitFor({ state: "visible", timeout: 10_000 });

    // 5. External Link sr-only "opens in a new tab"
    const externalLink = page.locator('a[href="https://ui.vllnt.com"]');
    assert.equal(await externalLink.getAttribute("target"), "_blank");
    const rel = (await externalLink.getAttribute("rel")) ?? "";
    assert.ok(rel.includes("noopener"), `Expected external link rel to include noopener, got "${rel}".`);
    const srOnlyText = await externalLink.locator(".sr-only").textContent();
    assert.ok(
      srOnlyText?.toLowerCase().includes("opens in a new tab"),
      `Expected external link sr-only text to mention "opens in a new tab", got "${srOnlyText}".`,
    );

    // 6. FlowDiagram CSS active
    await assertFlowDiagramStyled(page);

    // 7. Data-glass="on" surface present alongside flat default
    const glassBackdrop = await page
      .locator('[data-glass="on"] .vllnt-glass')
      .evaluate((element) => getComputedStyle(element).backdropFilter);
    assert.ok(
      glassBackdrop && glassBackdrop !== "none",
      `Expected data-glass="on" surface to activate backdrop-filter, got "${glassBackdrop}".`,
    );

    // 8. Breadcrumb SPA navigation to /about without full page reload
    await page.evaluate(() => {
      window.__vllntSpaMarker = "preserved";
    });
    await page
      .locator('nav[aria-label="Breadcrumb"] a[href="/about"]')
      .click();
    await page.waitForURL("**/about");
    await page
      .getByRole("heading", { name: "About Next.js Consumer" })
      .waitFor({ state: "visible" });
    const spaMarker = await page.evaluate(() => window.__vllntSpaMarker);
    assert.equal(
      spaMarker,
      "preserved",
      "Breadcrumb link should navigate client-side via NextAdapter without a full document reload.",
    );

    assert.deepEqual(consoleErrors, [], `Console errors during interactive checks: ${consoleErrors.join("; ")}`);
    assert.deepEqual(pageErrors, [], `Page errors during interactive checks: ${pageErrors.join("; ")}`);
    assert.deepEqual(failedRequests, [], `Failed requests during interactive checks: ${failedRequests.join("; ")}`);

    return {
      checks: [
        "button-state",
        "tabs-switch",
        "dialog-open-escape",
        "toast-render",
        "external-link-sr-only",
        "flow-diagram-css",
        "glass-opt-in",
        "breadcrumb-spa-nav",
      ],
      ok: true,
    };
  } finally {
    await context.close();
  }
}

async function runNextConsumerMutations(browser, url) {
  const cases = [];

  // Mutation 1: Inject unlabeled <button></button> + low-contrast text into live page
  {
    const session = await openThemedPage(browser, {
      height: 800,
      theme: "light",
      url,
      width: 1280,
    });
    try {
      await session.page.evaluate(() => {
        const main = document.querySelector("main") ?? document.body;
        const container = document.createElement("div");
        container.id = "anti-regression-a11y-mutation";
        const unlabeledButton = document.createElement("button");
        unlabeledButton.type = "button";
        const lowContrast = document.createElement("p");
        lowContrast.textContent = "Planted low contrast regression text";
        lowContrast.style.color = "#d4d4d4";
        lowContrast.style.backgroundColor = "#ffffff";
        container.append(unlabeledButton, lowContrast);
        main.append(container);
      });
      const audit = await runAxeAudit(session.page);
      const violationIds = audit.violations.map((v) => v.id);
      const caught =
        !audit.ok &&
        violationIds.includes("button-name") &&
        violationIds.includes("color-contrast");
      cases.push({
        caught,
        description:
          "Inject unlabeled <button> and low-contrast text into live Next.js page",
        expected: ["button-name", "color-contrast"],
        id: "next-a11y-unlabeled-and-low-contrast",
        observed: violationIds,
      });
    } finally {
      await session.context.close();
    }
  }

  // Mutation 2: Disable flow-diagram.css rules (.react-flow__pane) on live page
  {
    const session = await openThemedPage(browser, {
      height: 800,
      theme: "light",
      url,
      width: 1280,
    });
    try {
      await session.page.evaluate(() => {
        // Recursively delete @xyflow/react stylesheet rules (simulating missing @vllnt/ui/flow-diagram.css)
        const stripRules = (ruleList) => {
          if (!ruleList) return;
          for (let i = ruleList.length - 1; i >= 0; i -= 1) {
            const rule = ruleList[i];
            if (rule.cssRules && rule.cssRules.length > 0) {
              stripRules(rule.cssRules);
            }
            if (
              rule.selectorText &&
              (rule.selectorText.includes("react-flow__pane") ||
                rule.selectorText.includes("react-flow__container"))
            ) {
              rule.parentRule
                ? rule.parentRule.deleteRule(i)
                : rule.parentStyleSheet?.deleteRule(i);
            }
          }
        };
        for (const sheet of [...document.styleSheets]) {
          try {
            stripRules(sheet.cssRules);
          } catch {
            // Skip cross-origin sheets if any.
          }
        }
      });

      let caught = false;
      let errorMessage = "";
      try {
        await assertFlowDiagramStyled(session.page);
      } catch (error) {
        caught = true;
        errorMessage = error instanceof Error ? error.message : String(error);
      }
      cases.push({
        caught,
        description:
          "Strip .react-flow__pane rules (missing @vllnt/ui/flow-diagram.css) on live page",
        expected: ["assertFlowDiagramStyled throws"],
        id: "next-flow-diagram-css-stripped",
        observed: errorMessage || "did not throw",
      });
    } finally {
      await session.context.close();
    }
  }

  const caught = cases.filter((entry) => entry.caught).length;
  return {
    cases,
    caught,
    catchRate: cases.length === 0 ? 0 : caught / cases.length,
    ok: caught === cases.length,
    total: cases.length,
  };
}

/**
 * Empirical `0.4.0 -> packed` upgrade test following `packages/ui/MIGRATION.md`.
 * Phase 1: builds a Next.js 16 consumer against published `@vllnt/ui@0.4.0`.
 * Phase 2: upgrades strictly to `file:<tarballPath>`, adds `@vllnt/ui/flow-diagram.css`
 * and `NextAdapter`, rebuilds (`tsc --noEmit` + `next build`), and verifies live
 * browser invariants (0 console/page errors, FlowDiagram styled, Breadcrumb SPA, 0 axe violations).
 */
async function runUpgradeCheck(tarballPath, browser) {
  const started = performance.now();
  await mkdir(cacheBuildRoot(), { recursive: true });
  const upgradeDir = await mkdtemp(join(cacheBuildRoot(), "next-upgrade-"));
  let server;

  try {
    await mkdir(join(upgradeDir, "app/about"), { recursive: true });
    const workspaceManifest = JSON.parse(
      await readFile(resolve(packageDirectory, "../../package.json"), "utf8"),
    );

    const pinnedDeps = {};
    for (const name of PINNED_PACKAGES) {
      pinnedDeps[name] = resolveWorkspacePackageVersion(name);
    }

    const baseManifest = {
      dependencies: {
        ...pinnedDeps,
        "@vllnt/ui": "0.4.0",
      },
      name: "next-consumer-upgrade-040",
      packageManager: workspaceManifest.packageManager,
      private: true,
      scripts: {
        build: "next build",
        start: "next start",
        typecheck: "tsc --noEmit",
      },
      type: "module",
    };

    await writeFile(
      join(upgradeDir, "package.json"),
      `${JSON.stringify(baseManifest, null, 2)}\n`,
    );
    await cp(
      join(packageDirectory, "test/fixtures/next-consumer/next.config.mjs"),
      join(upgradeDir, "next.config.mjs"),
    );
    await cp(
      join(packageDirectory, "test/fixtures/next-consumer/postcss.config.mjs"),
      join(upgradeDir, "postcss.config.mjs"),
    );
    await cp(
      join(packageDirectory, "test/fixtures/next-consumer/tailwind.config.ts"),
      join(upgradeDir, "tailwind.config.ts"),
    );
    await cp(
      join(packageDirectory, "test/fixtures/next-consumer/tsconfig.json"),
      join(upgradeDir, "tsconfig.json"),
    );
    await cp(
      join(packageDirectory, "test/fixtures/next-consumer/app/css.d.ts"),
      join(upgradeDir, "app/css.d.ts"),
    );
    await cp(
      join(packageDirectory, "test/fixtures/next-consumer/app/icon.svg"),
      join(upgradeDir, "app/icon.svg"),
    );
    await cp(
      join(packageDirectory, "test/fixtures/next-consumer/app/about/page.tsx"),
      join(upgradeDir, "app/about/page.tsx"),
    );
    await cp(
      join(packageDirectory, "test/fixtures/next-consumer/app/page.tsx"),
      join(upgradeDir, "app/page.tsx"),
    );
    await cp(
      join(packageDirectory, "test/fixtures/next-consumer/app/showcase.tsx"),
      join(upgradeDir, "app/showcase.tsx"),
    );

    // 0.4.0 layout (before MIGRATION.md: no flow-diagram.css import, no NextAdapter)
    const layout040 = `import "@vllnt/ui/styles.css";

import type { ReactNode } from "react";

import { ThemeProvider } from "@vllnt/ui";

export const metadata = {
  description: "Upgrade baseline against @vllnt/ui@0.4.0.",
  title: "VLLNT UI 0.4.0 Upgrade Baseline",
};

export default function RootLayout({ children }: { children: ReactNode }): ReactNode {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <ThemeProvider attribute="class" defaultTheme="light" disableTransitionOnChange enableSystem={false}>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
`;
    // 0.4.0 Callout lacked variant="neutral"; use variant="note" in the shared baseline page,
    // and keep showcase compatible with both 0.4.0 and 0.5.0.
    const showcaseSource = await readFile(
      join(upgradeDir, "app/showcase.tsx"),
      "utf8",
    );
    await writeFile(
      join(upgradeDir, "app/showcase.tsx"),
      showcaseSource.replace('variant="neutral"', 'variant="note"'),
    );
    await writeFile(join(upgradeDir, "app/layout.tsx"), layout040);

    console.log("Next upgrade check: Phase 1 — install & build @vllnt/ui@0.4.0 baseline...");
    runSync(
      "pnpm",
      [
        "install",
        "--ignore-workspace",
        "--ignore-scripts",
        "--config.auto-install-peers=false",
      ],
      upgradeDir,
    );
    const tscBin = join(upgradeDir, "node_modules/.bin/tsc");
    const nextBin = join(upgradeDir, "node_modules/.bin/next");
    runSync(tscBin, ["--noEmit"], upgradeDir);
    runSync(nextBin, ["build"], upgradeDir);

    // Phase 2: upgrade to packed tarball + apply MIGRATION.md steps
    console.log("Next upgrade check: Phase 2 — upgrade to packed tarball per MIGRATION.md...");
    baseManifest.dependencies["@vllnt/ui"] = `file:${tarballPath}`;
    await writeFile(
      join(upgradeDir, "package.json"),
      `${JSON.stringify(baseManifest, null, 2)}\n`,
    );
    await cp(
      join(packageDirectory, "test/fixtures/next-consumer/app/layout.tsx"),
      join(upgradeDir, "app/layout.tsx"),
    );
    await rm(join(upgradeDir, ".next"), { force: true, recursive: true });

    runSync(
      "pnpm",
      [
        "install",
        "--ignore-workspace",
        "--ignore-scripts",
        "--prefer-offline",
        "--config.auto-install-peers=false",
      ],
      upgradeDir,
    );
    runSync(tscBin, ["--noEmit"], upgradeDir);
    runSync(nextBin, ["build"], upgradeDir);

    const port = await getFreePort();
    server = await startNextServer(upgradeDir, port);

    const session = await openThemedPage(browser, {
      height: 800,
      theme: "light",
      url: server.url,
      width: 1280,
    });
    try {
      await assertFlowDiagramStyled(session.page);
      const audit = await runAxeAudit(session.page);
      assert.equal(
        audit.violations.length,
        0,
        `Upgrade app axe violations: ${JSON.stringify(audit.violations, null, 2)}`,
      );
      await session.page.evaluate(() => {
        window.__vllntUpgradeSpa = "kept";
      });
      await session.page
        .locator('nav[aria-label="Breadcrumb"] a[href="/about"]')
        .click();
      await session.page.waitForURL("**/about");
      assert.equal(
        await session.page.evaluate(() => window.__vllntUpgradeSpa),
        "kept",
        "Upgraded app should perform client-side SPA navigation via NextAdapter.",
      );
      assert.deepEqual(session.consoleErrors, []);
      assert.deepEqual(session.pageErrors, []);
      assert.deepEqual(session.failedRequests, []);
    } finally {
      await session.context.close();
    }

    const durationMs = Math.round(performance.now() - started);
    console.log(
      `Next upgrade check: 0.4.0 -> packed upgrade verified (${durationMs}ms).`,
    );
    return { durationMs, fromVersion: "0.4.0", ok: true };
  } finally {
    try {
      await server?.stop();
    } finally {
      await rm(upgradeDir, { force: true, recursive: true });
    }
  }
}

/**
 * Full Layer 2 check: isolated Next.js 16 consumer build + real Chromium WCAG 2.2 AA
 * audit across 4 viewport x theme combinations + interactive flows + 2 planted
 * mutations (+ optional 0.4.0 -> packed upgrade check).
 */
export async function checkNextConsumer(
  tarballPath,
  packedManifest,
  { withMutations = true, withUpgrade = false } = {},
) {
  const started = performance.now();
  await mkdir(cacheBuildRoot(), { recursive: true });
  const consumerDir = await mkdtemp(join(cacheBuildRoot(), "next-consumer-"));
  let server;
  let browser;

  try {
    await cp(
      join(packageDirectory, "test/fixtures/next-consumer"),
      consumerDir,
      { recursive: true },
    );
    const manifestPath = join(consumerDir, "package.json");
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    const workspaceManifest = JSON.parse(
      await readFile(resolve(packageDirectory, "../../package.json"), "utf8"),
    );
    manifest.packageManager = workspaceManifest.packageManager;
    manifest.dependencies = {
      "@vllnt/ui": `file:${tarballPath}`,
    };
    for (const name of PINNED_PACKAGES) {
      manifest.dependencies[name] = resolveWorkspacePackageVersion(name);
    }
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

    console.log(
      `Next consumer: installing packed tarball (${packedManifest?.version ?? "local"}) + Next ${manifest.dependencies.next} outside workspace...`,
    );
    runSync(
      "pnpm",
      [
        "install",
        "--ignore-workspace",
        "--ignore-scripts",
        "--prefer-offline",
        "--config.auto-install-peers=false",
      ],
      consumerDir,
    );

    await writeFile(
      join(consumerDir, "assert-isolated-install.mjs"),
      `import assert from "node:assert/strict";
import { realpathSync } from "node:fs";
import { sep } from "node:path";
import { fileURLToPath } from "node:url";

const entry = realpathSync(fileURLToPath(import.meta.resolve("@vllnt/ui")));
assert.ok(
  entry.startsWith(process.cwd() + sep),
  \`Packed @vllnt/ui must resolve inside isolated consumer (\${process.cwd()}), got \${entry}.\`,
);
`,
    );
    runSync(process.execPath, ["assert-isolated-install.mjs"], consumerDir);

    const tscBin = join(consumerDir, "node_modules/.bin/tsc");
    const nextBin = join(consumerDir, "node_modules/.bin/next");

    console.log("Next consumer: running tsc --noEmit...");
    runSync(tscBin, ["--noEmit"], consumerDir);

    console.log("Next consumer: running next build...");
    runSync(nextBin, ["build"], consumerDir);

    const port = await getFreePort();
    server = await startNextServer(consumerDir, port);

    const chromium = await ensureChromium();
    browser = await chromium.launch({ channel: "chromium", headless: true });

    const matrixResults = [];
    for (const entry of VIEWPORT_THEME_MATRIX) {
      const session = await openThemedPage(browser, {
        height: entry.height,
        theme: entry.theme,
        url: server.url,
        width: entry.width,
      });
      try {
        await assertFlowDiagramStyled(session.page);
        const audit = await runAxeAudit(session.page);
        assert.deepEqual(
          session.consoleErrors,
          [],
          `Next consumer (${entry.name}) console errors: ${session.consoleErrors.join("; ")}`,
        );
        assert.deepEqual(
          session.pageErrors,
          [],
          `Next consumer (${entry.name}) page errors: ${session.pageErrors.join("; ")}`,
        );
        assert.deepEqual(
          session.failedRequests,
          [],
          `Next consumer (${entry.name}) failed requests: ${session.failedRequests.join("; ")}`,
        );
        assert.equal(
          audit.violations.length,
          0,
          `Next consumer (${entry.name}) WCAG 2.2 AA violations:\n${JSON.stringify(audit.violations, null, 2)}`,
        );
        matrixResults.push({
          axePasses: audit.passesCount,
          axeViolations: audit.violations.length,
          name: entry.name,
          ok: true,
        });
      } finally {
        await session.context.close();
      }
    }

    const interactive = await runInteractiveChecks(browser, server.url);

    let mutations = null;
    if (withMutations) {
      mutations = await runNextConsumerMutations(browser, server.url);
      if (!mutations.ok) {
        throw new Error(
          `Next consumer planted mutations escaped (${mutations.caught}/${mutations.total}): ${JSON.stringify(mutations.cases)}`,
        );
      }
    }

    let upgrade = null;
    if (withUpgrade) {
      upgrade = await runUpgradeCheck(tarballPath, browser);
    }

    const durationMs = Math.round(performance.now() - started);
    console.log(
      `Next consumer: passed (Next ${manifest.dependencies.next}, 4/4 viewport x theme WCAG 2.2 AA 0 violations, interactive flows OK${mutations ? `, mutations ${mutations.caught}/${mutations.total} caught` : ""}${upgrade ? ", 0.4.0->packed upgrade OK" : ""}; ${durationMs}ms).`,
    );

    return {
      durationMs,
      interactive,
      matrix: matrixResults,
      mutations,
      nextVersion: manifest.dependencies.next,
      ok: true,
      upgrade,
    };
  } finally {
    try {
      await browser?.close();
    } finally {
      try {
        await server?.stop();
      } finally {
        await rm(consumerDir, { force: true, recursive: true });
      }
    }
  }
}

function parseCliArgs(argv) {
  let tarballPath = null;
  let withMutations = true;
  let withUpgrade = false;
  let json = false;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--") {
      continue;
    } else if (arg === "--no-mutations") {
      withMutations = false;
    } else if (arg === "--with-upgrade") {
      withUpgrade = true;
    } else if (arg === "--json") {
      json = true;
    } else if (arg === "--tarball" && argv[index + 1]) {
      tarballPath = resolve(argv[index + 1]);
      index += 1;
    } else if (arg.startsWith("--tarball=")) {
      tarballPath = resolve(arg.slice("--tarball=".length));
    } else if (arg === "--help" || arg === "-h") {
      console.log(
        "Usage: node packages/ui/scripts/check-next-consumer.mjs [--tarball <path>] [--no-mutations] [--with-upgrade] [--json]",
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return { json, tarballPath, withMutations, withUpgrade };
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const { json, tarballPath, withMutations, withUpgrade } = parseCliArgs(
    process.argv.slice(2),
  );
  let packedTempDir = null;
  let resolvedTarball = tarballPath;

  try {
    if (!resolvedTarball) {
      await mkdir(cacheBuildRoot(), { recursive: true });
      packedTempDir = await mkdtemp(join(cacheBuildRoot(), "next-pack-"));
      const packOutput = runSync(
        "pnpm",
        ["pack", "--pack-destination", packedTempDir],
        packageDirectory,
        { quiet: true },
      );
      const tarballLine = packOutput.trim().split("\n").at(-1);
      if (!tarballLine?.endsWith(".tgz")) {
        throw new Error(`Could not determine tarball from pnpm pack: ${packOutput}`);
      }
      resolvedTarball = resolve(packageDirectory, tarballLine);
    }

    const packedManifest = JSON.parse(
      await readFile(join(packageDirectory, "package.json"), "utf8"),
    );
    const report = await checkNextConsumer(resolvedTarball, packedManifest, {
      withMutations,
      withUpgrade,
    });
    if (json) {
      console.log(JSON.stringify(report, null, 2));
    }
  } finally {
    if (packedTempDir) {
      await rm(packedTempDir, { force: true, recursive: true });
    }
  }
}
