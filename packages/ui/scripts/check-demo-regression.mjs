#!/usr/bin/env node
/**
 * Layer 3 — Cross-Origin Live Demo Anti-Regression Probe + 4 Hostile-Demo Mutations.
 *
 * Serves `storybook-static` on `http://127.0.0.1:<sbPort>` and embeds each demo in
 * a cross-origin host page (`http://localhost:<hostPort>`) with a focused parent
 * `<input>`, enforcing all 8 demo invariants across 3 widths (1100x450, 750x450,
 * 375x450) x 2 motion modes (animated `globals=demo:true` + `prefers-reduced-motion: reduce`),
 * plus 4 planted hostile-demo mutations served from the same cross-origin server.
 *
 * Usage:
 *   node packages/ui/scripts/check-demo-regression.mjs [--sample | --all | --demos=id1,id2] [--storybook-dir <dir>] [--no-mutations] [--json]
 */

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const packageDirectory = resolve(import.meta.dirname, "..");
const repoRoot = resolve(packageDirectory, "../..");
const defaultStorybookDir = join(packageDirectory, "storybook-static");
const demosCatalogPath = join(
  repoRoot,
  "apps/registry/lib/component-demos.json",
);

/** Deterministic 8-demo sample spanning atoms, molecules, organisms, templates, nav, clipboard, theme, and dialogs. */
export const DEFAULT_SAMPLE_DEMO_IDS = [
  "core-link--demo",
  "utility-themeswitcher--demo",
  "content-codeblock--demo",
  "utility-sharedialog--demo",
  "layout-siteheader--demo",
  "layout-siteshell--demo",
  "overlay-dialog--demo",
  "navigation-tabs--demo",
];

const DEMO_WIDTHS = [1100, 750, 375];
const IFRAME_HEIGHT = 450;
const HEIGHT_TOLERANCE_PX = 2;

const MIME_TYPES = {
  ".cjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

const HOSTILE_MUTATION_SPECS = [
  {
    description: "Hostile demo calls el.focus() during playback (steals focus from parent host input)",
    expectedInvariant: "host-focus-preserved",
    html: `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>Hostile Focus Steal</title></head>
  <body style="margin:0;padding:12px;">
    <div id="storybook-root">
      <button id="stealer" type="button">Steal focus</button>
    </div>
    <div id="sb-demo-overlay" data-demo-loop="1">
      <button data-demo-control type="button">Pause demo</button>
    </div>
    <script>
      setTimeout(() => {
        document.getElementById("stealer").focus();
        document.getElementById("sb-demo-overlay").dataset.demoLoop = "2";
      }, 150);
    </script>
  </body>
</html>`,
    id: "hostile-focus-steal",
  },
  {
    description: "Hostile demo writes a non-Storybook localStorage key",
    expectedInvariant: "storage-and-dom-isolation",
    html: `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>Hostile Storage Leak</title></head>
  <body style="margin:0;padding:12px;">
    <div id="storybook-root"><p>Storage leak demo</p></div>
    <div id="sb-demo-overlay" data-demo-loop="1">
      <button data-demo-control type="button">Pause demo</button>
    </div>
    <script>
      setTimeout(() => {
        localStorage.setItem("anti-regression-leak", "1");
        document.getElementById("sb-demo-overlay").dataset.demoLoop = "2";
      }, 120);
    </script>
  </body>
</html>`,
    id: "hostile-storage-leak",
  },
  {
    description: "Hostile demo scrolls the outer iframe via window.scrollTo(0, 120)",
    expectedInvariant: "iframe-scroll-zero",
    html: `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>Hostile Scroll Jump</title></head>
  <body style="margin:0;padding:12px;height:1200px;">
    <div id="storybook-root"><p>Scroll jump demo</p></div>
    <div id="sb-demo-overlay" data-demo-loop="1">
      <button data-demo-control type="button">Pause demo</button>
    </div>
    <script>
      setTimeout(() => {
        window.scrollTo(0, 120);
        document.getElementById("sb-demo-overlay").dataset.demoLoop = "2";
      }, 120);
    </script>
  </body>
</html>`,
    id: "hostile-scroll-jump",
  },
  {
    description: "Hostile demo renders a visible control at top: 470px (exceeds 450px iframe height)",
    expectedInvariant: "viewport-height-fit",
    html: `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>Hostile Overflow</title></head>
  <body style="margin:0;padding:0;position:relative;height:600px;">
    <div id="storybook-root">
      <button type="button" style="position:absolute;top:470px;left:16px;height:36px;">Overflowed control</button>
    </div>
    <div id="sb-demo-overlay" data-demo-loop="1">
      <button data-demo-control type="button">Pause demo</button>
    </div>
    <script>
      setTimeout(() => {
        document.getElementById("sb-demo-overlay").dataset.demoLoop = "2";
      }, 120);
    </script>
  </body>
</html>`,
    id: "hostile-overflow",
  },
];

async function ensureChromium() {
  const { chromium } = await import("playwright");
  if (!existsSync(chromium.executablePath())) {
    const result = spawnSync(
      "pnpm",
      ["exec", "playwright", "install", "--no-shell", "chromium"],
      { cwd: packageDirectory, stdio: "inherit" },
    );
    if (result.status !== 0) {
      throw new Error("Failed to install Playwright Chromium.");
    }
  }
  return chromium;
}

function startStorybookServer(storybookDir) {
  const hostileByPath = new Map(
    HOSTILE_MUTATION_SPECS.map((spec) => [`/__hostile__/${spec.id}.html`, spec.html]),
  );

  return new Promise((resolveServer, reject) => {
    const server = createServer((req, res) => {
      const requestUrl = new URL(req.url ?? "/", "http://127.0.0.1");
      const pathname = decodeURIComponent(requestUrl.pathname);

      if (hostileByPath.has(pathname)) {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(hostileByPath.get(pathname));
        return;
      }

      const relPath = normalize(pathname === "/" ? "/index.html" : pathname).replace(
        /^(\.\.(\/|\\|$))+/,
        "",
      );
      let filePath = join(storybookDir, relPath);
      if (existsSync(filePath) && statSync(filePath).isDirectory()) {
        filePath = join(filePath, "index.html");
      }
      if (!existsSync(filePath) || !statSync(filePath).isFile()) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Not found");
        return;
      }
      const contentType =
        MIME_TYPES[extname(filePath).toLowerCase()] ?? "application/octet-stream";
      res.writeHead(200, { "Content-Type": contentType });
      res.end(readFileSync(filePath));
    });

    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      resolveServer({
        close: () =>
          new Promise((done, fail) => {
            server.closeAllConnections?.();
            server.close((error) => (error ? fail(error) : done()));
          }),
        origin: `http://127.0.0.1:${port}`,
        port,
      });
    });
  });
}

function startHostServer() {
  const targets = new Map();
  let nextTargetId = 0;

  return new Promise((resolveServer, reject) => {
    const server = createServer((req, res) => {
      const requestUrl = new URL(req.url ?? "/", "http://localhost");
      if (requestUrl.pathname === "/favicon.ico") {
        res.writeHead(204);
        res.end();
        return;
      }
      const match = /^\/probe\/(target-\d+)$/.exec(requestUrl.pathname);
      const target = match ? targets.get(match[1]) : undefined;
      if (!target) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Not found");
        return;
      }

      const escapedSrc = target.iframeUrl
        .replaceAll("&", "&amp;")
        .replaceAll('"', "&quot;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;");

      const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Cross-Origin Demo Host</title>
    <style>
      body { margin: 0; padding: 16px; font-family: ui-monospace, monospace; background: #fff; color: #000; }
      #host-input { display: block; margin-bottom: 12px; padding: 6px 10px; border: 1px solid #333; width: 320px; }
      #demo-frame { display: block; border: 1px solid #ccc; width: ${target.width}px; height: ${target.height}px; }
    </style>
  </head>
  <body>
    <label for="host-input">Host focus sentinel</label>
    <input id="host-input" type="text" value="keep focus here" />
    <iframe id="demo-frame" title="Embedded demo" width="${target.width}" height="${target.height}" src="${escapedSrc}"></iframe>
    <script>
      window.__hostBlurCount = 0;
      window.__hostBlurs = [];
      const input = document.getElementById("host-input");
      input.focus();
      input.addEventListener("blur", () => {
        window.__hostBlurCount += 1;
        window.__hostBlurs.push({
          activeTag: document.activeElement ? document.activeElement.tagName : null,
          activeId: document.activeElement ? document.activeElement.id : null,
          time: performance.now(),
        });
      });
    </script>
  </body>
</html>`;
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(html);
    });

    server.on("error", reject);
    server.listen(0, "localhost", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      const origin = `http://localhost:${port}`;
      resolveServer({
        close: () =>
          new Promise((done, fail) => {
            targets.clear();
            server.closeAllConnections?.();
            server.close((error) => (error ? fail(error) : done()));
          }),
        origin,
        port,
        registerTarget({ allowedOrigin, height, iframeUrl, width }) {
          if (
            typeof iframeUrl !== "string" ||
            !iframeUrl.startsWith(allowedOrigin)
          ) {
            throw new Error(
              `Refusing to register iframe URL outside ${allowedOrigin}.`,
            );
          }
          if (!Number.isInteger(width) || width <= 0) {
            throw new Error(`Invalid probe width: ${String(width)}`);
          }
          if (!Number.isInteger(height) || height <= 0) {
            throw new Error(`Invalid probe height: ${String(height)}`);
          }
          nextTargetId += 1;
          const id = `target-${nextTargetId}`;
          targets.set(id, { height, iframeUrl, width });
          return { id, url: `${origin}/probe/${id}` };
        },
        unregisterTarget(id) {
          targets.delete(id);
        },
      });
    });
  });
}

function isStorybookStorageKey(key) {
  return (
    key.startsWith("@storybook/") ||
    key.startsWith("storybook") ||
    key.startsWith("sb-") ||
    key.startsWith("__sb")
  );
}

function isStorybookRootClass(className) {
  return className.startsWith("sb-");
}

function isAllowedRequestUrl(urlString, allowedOrigins) {
  if (
    urlString.startsWith("data:") ||
    urlString.startsWith("blob:") ||
    urlString.startsWith("about:")
  ) {
    return true;
  }
  try {
    const parsed = new URL(urlString);
    return allowedOrigins.has(parsed.origin);
  } catch {
    return false;
  }
}

/**
 * Probes one cross-origin embedded demo (real or hostile synthetic) under a
 * specific width & motion setting, returning structured invariant results.
 */
async function probeEmbeddedTarget(
  browser,
  {
    hostServer,
    sbOrigin,
    iframeUrl,
    width,
    reducedMotion,
    durationMs,
    testPauseResume = false,
    isHostile = false,
  },
) {
  const hostOrigin = hostServer.origin;
  const allowedOrigins = new Set([hostOrigin, sbOrigin]);
  const registered = hostServer.registerTarget({
    allowedOrigin: sbOrigin,
    height: IFRAME_HEIGHT,
    iframeUrl,
    width,
  });
  const context = await browser.newContext({
    reducedMotion: reducedMotion ? "reduce" : "no-preference",
    viewport: { height: 760, width: Math.max(width + 64, 520) },
  });

  // Track any scroll inside the iframe even if transient.
  await context.addInitScript(() => {
    window.__vllntMaxScrollY = 0;
    const recordScroll = () => {
      const y = Math.max(
        window.scrollY || 0,
        document.documentElement?.scrollTop || 0,
        document.body?.scrollTop || 0,
      );
      if (y > window.__vllntMaxScrollY) {
        window.__vllntMaxScrollY = y;
      }
    };
    window.addEventListener("scroll", recordScroll, { passive: true });
  });

  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  const externalRequests = [];
  let popupCount = 0;

  context.on("page", () => {
    popupCount += 1;
  });
  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => {
    pageErrors.push(error.message);
  });
  page.on("request", (request) => {
    const reqUrl = request.url();
    if (!isAllowedRequestUrl(reqUrl, allowedOrigins)) {
      externalRequests.push(`${request.method()} ${reqUrl}`);
    }
  });

  const failures = [];
  const fail = (invariant, message) => {
    failures.push({ invariant, message });
  };

  try {
    await page.goto(registered.url, { waitUntil: "domcontentloaded" });

    // Ensure parent input starts focused cleanly before demo steps execute.
    await page.evaluate(() => {
      const input = document.getElementById("host-input");
      if (input) input.focus();
      window.__hostBlurCount = 0;
      window.__hostBlurs = [];
    });

    const iframeElement = await page.waitForSelector("#demo-frame", {
      timeout: 15_000,
    });
    const frame = await iframeElement.contentFrame();
    if (!frame) {
      fail("playback-contract", "Could not attach to cross-origin demo iframe.");
      return { failures, ok: false };
    }

    // Wait for story root to render content.
    await frame.waitForFunction(
      () => {
        const root = document.getElementById("storybook-root");
        return Boolean(root && root.childElementCount > 0);
      },
      { timeout: 20_000 },
    );

    const baselineRootClassSet = new Set(
      await frame.evaluate(() =>
        [...document.documentElement.classList].filter(
          (cls) => !cls.startsWith("sb-"),
        ),
      ),
    );

    // Wait for playback completion according to motion mode.
    if (!reducedMotion) {
      const loopTimeout = isHostile
        ? 4000
        : Math.max(Math.round(durationMs * 2.4), 14_000);
      try {
        await frame.waitForFunction(
          () => {
            const overlay = document.getElementById("sb-demo-overlay");
            return Boolean(
              overlay && Number(overlay.dataset.demoLoop ?? "0") >= 2,
            );
          },
          { timeout: loopTimeout },
        );
      } catch {
        const loopValue = await frame
          .evaluate(
            () =>
              document.getElementById("sb-demo-overlay")?.dataset.demoLoop ??
              "none",
          )
          .catch(() => "unreachable");
        fail(
          "playback-contract",
          `Animated demo did not reach loop >= 2 within ${loopTimeout}ms (data-demo-loop=${loopValue}).`,
        );
      }
    } else {
      // Reduced motion: wait for full-speed play to settle, verify no looping overlay & final state holds.
      await page.waitForTimeout(1400);
      const snapshotA = await frame.evaluate(() => {
        const overlay = document.getElementById("sb-demo-overlay");
        const root = document.getElementById("storybook-root");
        return {
          overlayHidden: !overlay || overlay.hidden,
          rootTextLength: (root?.innerText ?? "").trim().length,
          rootHtmlLength: (root?.innerHTML ?? "").length,
        };
      });
      await page.waitForTimeout(450);
      const snapshotB = await frame.evaluate(() => {
        const overlay = document.getElementById("sb-demo-overlay");
        const root = document.getElementById("storybook-root");
        return {
          overlayHidden: !overlay || overlay.hidden,
          rootHtmlLength: (root?.innerHTML ?? "").length,
        };
      });
      if (!snapshotA.overlayHidden || !snapshotB.overlayHidden) {
        fail(
          "playback-contract",
          "Reduced-motion demo showed an active animated overlay instead of hiding it.",
        );
      }
      if (snapshotA.rootHtmlLength === 0) {
        fail(
          "playback-contract",
          "Reduced-motion demo rendered empty #storybook-root.",
        );
      }
    }

    // Invariant 1: Host <input> stayed focused (0 blurs) BEFORE any manual pause click!
    const hostFocusState = await page.evaluate(() => ({
      activeId: document.activeElement?.id ?? null,
      blurCount: window.__hostBlurCount ?? 0,
      blurs: window.__hostBlurs ?? [],
    }));
    if (
      hostFocusState.blurCount > 0 ||
      hostFocusState.activeId !== "host-input"
    ) {
      fail(
        "host-focus-preserved",
        `Host input lost focus: blurCount=${hostFocusState.blurCount}, activeId=${hostFocusState.activeId}.`,
      );
    }

    // Invariant 2: Outer iframe scrollTop === 0
    const scrollState = await frame.evaluate(() => {
      const currentY = Math.max(
        window.scrollY || 0,
        document.documentElement?.scrollTop || 0,
        document.body?.scrollTop || 0,
      );
      return {
        currentY,
        maxY: Math.max(currentY, window.__vllntMaxScrollY || 0),
      };
    });
    if (scrollState.maxY > 0) {
      fail(
        "iframe-scroll-zero",
        `Outer iframe scrolled during playback: currentY=${scrollState.currentY}, maxY=${scrollState.maxY}.`,
      );
    }

    // Invariant 3: Visible scripted controls & status fit within 450px iframe height
    const overflowMetrics = await frame.evaluate((maxHeight) => {
      const selector = [
        "button",
        '[role="button"]',
        '[role="tab"]',
        '[role="dialog"]',
        '[role="status"]',
        '[role="alert"]',
        "[data-demo-control]",
        "input",
        "select",
        "textarea",
        "a[href]",
      ].join(", ");

      const isClippedByScrollableAncestor = (el) => {
        let parent = el.parentElement;
        while (parent && parent !== document.body && parent !== document.documentElement) {
          const style = getComputedStyle(parent);
          const overflowY = style.overflowY;
          if (overflowY === "auto" || overflowY === "scroll" || overflowY === "hidden" || overflowY === "clip") {
            const parentRect = parent.getBoundingClientRect();
            if (parentRect.bottom <= maxHeight) {
              return true;
            }
          }
          parent = parent.parentElement;
        }
        return false;
      };

      const offending = [];
      let maxBottom = 0;

      for (const el of document.querySelectorAll(selector)) {
        if (el.closest('[aria-hidden="true"]')) continue;
        const style = getComputedStyle(el);
        if (
          style.display === "none" ||
          style.visibility === "hidden" ||
          Number(style.opacity) === 0
        ) {
          continue;
        }
        const rect = el.getBoundingClientRect();
        // Skip zero-size or sr-only (1x1 clipped) elements
        if (rect.width <= 1 || rect.height <= 1) continue;
        if (isClippedByScrollableAncestor(el)) continue;

        if (rect.bottom > maxBottom) {
          maxBottom = rect.bottom;
        }
        if (rect.bottom > maxHeight) {
          offending.push({
            bottom: Math.round(rect.bottom),
            tag: el.tagName.toLowerCase(),
            text: (el.textContent ?? "").trim().slice(0, 40),
            top: Math.round(rect.top),
          });
        }
      }

      return {
        maxBottom: Math.round(maxBottom),
        offending: offending.slice(0, 5),
      };
    }, IFRAME_HEIGHT + HEIGHT_TOLERANCE_PX);

    if (overflowMetrics.offending.length > 0) {
      fail(
        "viewport-height-fit",
        `Visible controls exceed ${IFRAME_HEIGHT}px iframe height (maxBottom=${overflowMetrics.maxBottom}px): ${JSON.stringify(overflowMetrics.offending)}`,
      );
    }

    // Invariant 6 & 7: Storage/cookie/root-class isolation + navigator.clipboard own-descriptor cleanliness
    const isolation = await frame.evaluate(() => {
      const localKeys = Object.keys(window.localStorage);
      const sessionKeys = Object.keys(window.sessionStorage);
      const cookies = document.cookie;
      const rootClasses = [...document.documentElement.classList];
      const hasClipboardOwnDescriptor = Object.prototype.hasOwnProperty.call(
        navigator,
        "clipboard",
      );
      return {
        cookies,
        hasClipboardOwnDescriptor,
        localKeys,
        rootClasses,
        sessionKeys,
      };
    });

    const badLocalKeys = isolation.localKeys.filter(
      (key) => !isStorybookStorageKey(key),
    );
    const badSessionKeys = isolation.sessionKeys.filter(
      (key) => !isStorybookStorageKey(key),
    );
    const extraRootClasses = isolation.rootClasses.filter(
      (cls) => !isStorybookRootClass(cls) && !baselineRootClassSet.has(cls),
    );
    if (
      badLocalKeys.length > 0 ||
      badSessionKeys.length > 0 ||
      isolation.cookies.length > 0 ||
      extraRootClasses.length > 0
    ) {
      fail(
        "storage-and-dom-isolation",
        `Storage/DOM leak detected — localStorage: [${badLocalKeys.join(", ")}], sessionStorage: [${badSessionKeys.join(", ")}], cookies: "${isolation.cookies}", extraRootClasses: [${extraRootClasses.join(", ")}].`,
      );
    }

    if (isolation.hasClipboardOwnDescriptor) {
      fail(
        "clipboard-descriptor-clean",
        "navigator.clipboard own-property descriptor leaked on iframe navigator.",
      );
    }

    // Invariant 4 (part 2): Pause / resume control check on animated primary width (non-hostile)
    if (!reducedMotion && testPauseResume && !isHostile) {
      const control = frame.locator("[data-demo-control]");
      const visible = await control.isVisible().catch(() => false);
      if (!visible) {
        fail("playback-contract", "Animated demo is missing visible [data-demo-control] Pause button.");
      } else {
        await control.click();
        await frame
          .waitForFunction(
            () =>
              document
                .querySelector("[data-demo-control]")
                ?.textContent?.trim() === "Play demo",
            { timeout: 5000 },
          )
          .catch(() => {
            fail(
              "playback-contract",
              'Clicking "Pause demo" did not switch button label to "Play demo".',
            );
          });
        const pausedLoop = await frame.evaluate(
          () => document.getElementById("sb-demo-overlay")?.dataset.demoLoop,
        );
        await page.waitForTimeout(350);
        const loopAfterPause = await frame.evaluate(
          () => document.getElementById("sb-demo-overlay")?.dataset.demoLoop,
        );
        if (pausedLoop !== loopAfterPause) {
          fail(
            "playback-contract",
            `Demo loop advanced while paused (${pausedLoop} -> ${loopAfterPause}).`,
          );
        }
        await control.click();
        await frame
          .waitForFunction(
            () =>
              document
                .querySelector("[data-demo-control]")
                ?.textContent?.trim() === "Pause demo",
            { timeout: 5000 },
          )
          .catch(() => {
            fail(
              "playback-contract",
              'Clicking "Play demo" did not resume back to "Pause demo".',
            );
          });
      }
    }

    // Invariant 5: Zero external network requests, zero console/page errors
    if (
      externalRequests.length > 0 ||
      consoleErrors.length > 0 ||
      pageErrors.length > 0
    ) {
      fail(
        "network-and-errors",
        `External requests: [${externalRequests.join(", ")}], consoleErrors: [${consoleErrors.join("; ")}], pageErrors: [${pageErrors.join("; ")}].`,
      );
    }

    // Invariant 8: Zero navigation escapes / new tabs
    const currentParentUrl = page.url();
    const currentIframeUrl = frame.url();
    if (
      popupCount > 0 ||
      context.pages().length !== 1 ||
      !currentParentUrl.startsWith(hostOrigin) ||
      !currentIframeUrl.startsWith(sbOrigin)
    ) {
      fail(
        "no-navigation-escape",
        `Navigation escape detected: popups=${popupCount}, pages=${context.pages().length}, parent=${currentParentUrl}, iframe=${currentIframeUrl}.`,
      );
    }

    return {
      failures,
      ok: failures.length === 0,
    };
  } finally {
    hostServer.unregisterTarget(registered.id);
    await context.close();
  }
}

/**
 * Runs Layer 3 cross-origin live demo anti-regression probe + 4 hostile-demo mutations.
 */
export async function checkDemoRegression({
  storybookDir = defaultStorybookDir,
  mode = "sample",
  demoIds = null,
  withMutations = true,
} = {}) {
  const started = performance.now();
  if (!existsSync(join(storybookDir, "iframe.html"))) {
    throw new Error(
      `Missing built Storybook at ${storybookDir} (iframe.html not found). Build Storybook first.`,
    );
  }

  const catalog = JSON.parse(readFileSync(demosCatalogPath, "utf8"));
  const catalogById = new Map(catalog.map((entry) => [entry.id, entry]));

  let selectedDemos;
  if (demoIds && demoIds.length > 0) {
    selectedDemos = demoIds.map((id) => {
      const entry = catalogById.get(id);
      if (!entry) {
        throw new Error(`Demo ID "${id}" not found in component-demos.json.`);
      }
      return entry;
    });
  } else if (mode === "all") {
    selectedDemos = catalog;
  } else {
    selectedDemos = DEFAULT_SAMPLE_DEMO_IDS.map((id) => {
      const entry = catalogById.get(id);
      if (!entry) {
        throw new Error(`Sample demo ID "${id}" missing from component-demos.json.`);
      }
      return entry;
    });
  }

  let sbServer;
  let hostServer;
  let browser;

  try {
    [sbServer, hostServer] = await Promise.all([
      startStorybookServer(storybookDir),
      startHostServer(),
    ]);
    const chromium = await ensureChromium();
    browser = await chromium.launch({ channel: "chromium", headless: true });

    const demoResults = [];
    for (const demo of selectedDemos) {
      const iframeUrl = `${sbServer.origin}/iframe.html?id=${encodeURIComponent(demo.id)}&viewMode=story&globals=demo:true`;

      // Run the 3 widths concurrently in isolated BrowserContexts per motion mode.
      const animatedRuns = await Promise.all(
        DEMO_WIDTHS.map(async (width) => {
          const result = await probeEmbeddedTarget(browser, {
            durationMs: demo.durationMs,
            hostServer,
            iframeUrl,
            reducedMotion: false,
            sbOrigin: sbServer.origin,
            testPauseResume: width === 1100,
            width,
          });
          return { mode: "animated", width, ...result };
        }),
      );

      const reducedRuns = await Promise.all(
        DEMO_WIDTHS.map(async (width) => {
          const result = await probeEmbeddedTarget(browser, {
            durationMs: demo.durationMs,
            hostServer,
            iframeUrl,
            reducedMotion: true,
            sbOrigin: sbServer.origin,
            testPauseResume: false,
            width,
          });
          return { mode: "reduced-motion", width, ...result };
        }),
      );

      const runs = [...animatedRuns, ...reducedRuns];
      const demoOk = runs.every((run) => run.ok);
      demoResults.push({
        component: demo.component,
        id: demo.id,
        ok: demoOk,
        runs,
      });

      console.log(
        `${demoOk ? "ok  " : "FAIL"}  [demo] ${demo.id} (${runs.filter((r) => r.ok).length}/${runs.length} viewport x motion runs passed)`,
      );
      if (!demoOk) {
        for (const failedRun of runs.filter((r) => !r.ok)) {
          for (const failure of failedRun.failures) {
            console.error(
              `      ${failedRun.width}x${IFRAME_HEIGHT} (${failedRun.mode}) [${failure.invariant}]: ${failure.message}`,
            );
          }
        }
      }
    }

    let mutations = null;
    if (withMutations) {
      const cases = [];
      for (const spec of HOSTILE_MUTATION_SPECS) {
        const hostileUrl = `${sbServer.origin}/__hostile__/${spec.id}.html`;
        const probeResult = await probeEmbeddedTarget(browser, {
          durationMs: 2000,
          hostServer,
          iframeUrl: hostileUrl,
          isHostile: true,
          reducedMotion: false,
          sbOrigin: sbServer.origin,
          testPauseResume: false,
          width: 1100,
        });
        const triggeredInvariants = probeResult.failures.map((f) => f.invariant);
        const caught =
          !probeResult.ok &&
          triggeredInvariants.includes(spec.expectedInvariant);
        cases.push({
          caught,
          description: spec.description,
          expectedInvariant: spec.expectedInvariant,
          id: spec.id,
          triggeredInvariants,
        });
        console.log(
          `${caught ? "ok  " : "FAIL"}  [hostile-mutation] ${spec.id}: ${caught ? "CAUGHT" : "ESCAPED"} (${spec.expectedInvariant})`,
        );
      }

      const caughtCount = cases.filter((entry) => entry.caught).length;
      mutations = {
        cases,
        caught: caughtCount,
        catchRate: cases.length === 0 ? 0 : caughtCount / cases.length,
        ok: caughtCount === cases.length,
        total: cases.length,
      };
    }

    const demosOk = demoResults.every((entry) => entry.ok);
    const ok = demosOk && (!withMutations || Boolean(mutations?.ok));
    const durationMs = Math.round(performance.now() - started);

    return {
      demos: demoResults,
      demosPassed: demoResults.filter((entry) => entry.ok).length,
      demosTotal: demoResults.length,
      durationMs,
      mode: demoIds ? "custom" : mode,
      mutations,
      ok,
    };
  } finally {
    try {
      await browser?.close();
    } finally {
      await Promise.allSettled([
        sbServer?.close(),
        hostServer?.close(),
      ]);
    }
  }
}

function parseCliArgs(argv) {
  let storybookDir = defaultStorybookDir;
  let mode = "sample";
  let demoIds = null;
  let withMutations = true;
  let json = false;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--") {
      continue;
    } else if (arg === "--sample") {
      mode = "sample";
    } else if (arg === "--all") {
      mode = "all";
    } else if (arg.startsWith("--demos=")) {
      demoIds = arg
        .slice("--demos=".length)
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean);
    } else if (arg === "--demos" && argv[index + 1]) {
      demoIds = argv[index + 1]
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean);
      index += 1;
    } else if (arg === "--storybook-dir" && argv[index + 1]) {
      storybookDir = resolve(argv[index + 1]);
      index += 1;
    } else if (arg.startsWith("--storybook-dir=")) {
      storybookDir = resolve(arg.slice("--storybook-dir=".length));
    } else if (arg === "--no-mutations") {
      withMutations = false;
    } else if (arg === "--with-mutations") {
      withMutations = true;
    } else if (arg === "--json") {
      json = true;
    } else if (arg === "--help" || arg === "-h") {
      console.log(
        "Usage: node packages/ui/scripts/check-demo-regression.mjs [--sample | --all | --demos=id1,id2] [--storybook-dir <dir>] [--no-mutations] [--json]",
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return { demoIds, json, mode, storybookDir, withMutations };
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const options = parseCliArgs(process.argv.slice(2));
  const report = await checkDemoRegression(options);
  if (options.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(
      `Demo regression summary: ${report.demosPassed}/${report.demosTotal} demos passed${report.mutations ? `, hostile mutations ${report.mutations.caught}/${report.mutations.total} caught` : ""} (${report.durationMs}ms).`,
    );
  }
  if (!report.ok) {
    process.exitCode = 1;
  }
}
