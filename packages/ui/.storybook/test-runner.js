import axe from "axe-core";
import { getStoryContext } from "@storybook/test-runner";

/**
 * Storybook test-runner hooks.
 *
 * Every story fails on console errors, React warnings and axe-core
 * violations (WCAG 2.0/2.1/2.2 A + AA), checked in the light and dark theme,
 * each with the glass and the solid material (`html[data-glass="off"]`).
 *
 * Stories render with `prefers-reduced-motion: reduce`. Under it a story may
 * not run an endless animation (WCAG 2.2.2, 2.3.3) except a loader marked
 * `data-motion="essential"`, and every element reached
 * with Tab must look different when focused (WCAG 2.4.7).
 *
 * Axe runs `target-size` (WCAG 2.5.8) through the `wcag22aa` tag. Axe has no
 * rule for WCAG 1.4.13 (content on hover or focus), so the runner checks it:
 * content a hover trigger shows must close on Escape and the same content
 * (matched by its text) must also show when keyboard focus reaches the
 * trigger, or on Enter for a disclosure trigger (`aria-expanded`,
 * `aria-haspopup`), so nothing is hover-only (docs/foundations/SPATIAL.md
 * §4.2). The keyboard target is the focusable element the pointer was on,
 * which owns what showed (a map hovered over one of its markers), else the
 * trigger or what it holds. A hover trigger is an element with a React pointer or mouse
 * enter/over/move handler, a Tooltip or HoverCard trigger, or an element a
 * `role="tooltip"` names or describes. Content revealed by a CSS `:hover`
 * rule alone, on an element with none of those, is not found. The runner
 * visits the first 6 triggers per story (`MAX_HOVER_TRIGGERS`) and waits up
 * to 1.2 s for content to open (`REVEAL_TIMEOUT`).
 *
 * A story that needs an accessibility exception declares it where it lives,
 * with a reason the runner requires:
 *
 *   parameters: {
 *     a11y: {
 *       config: {
 *         rules: [{ id: "color-contrast", enabled: false, reason: "…" }],
 *       },
 *     },
 *   }
 *
 * `a11y.test: "off"` (or `a11y.disable: true`) skips axe for a story and also
 * needs `a11y.reason`. `a11y.motion: { reason }` allows an endless animation
 * under reduced motion, `a11y.focus: { reason }` skips the focus check and
 * `a11y.hover: { reason }` the hover-content check.
 *
 * A planted story (`.storybook/a11y-gate.stories.tsx`) lists the findings it
 * must produce, `a11y.expect: ["target-size"]`, with an `a11y.reason`. It
 * passes only when the runner reports exactly those finding ids, so the gate
 * proves on every run that it still catches them.
 */

const pageConsoleErrors = new Map();
const pageConsoleWarnings = new Map();

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/** Page-scaffold rules: a story canvas is a fragment, not a document. */
const PAGE_LEVEL_RULES = [
  "bypass",
  "document-title",
  "html-has-lang",
  "landmark-one-main",
  "page-has-heading-one",
  "region",
];

const THEMES = ["light", "dark"];
const MATERIALS = ["glass", "solid"];
/** Most Tab stops visited per story by the focus check. */
const MAX_TAB_STOPS = 12;
/** Most hover triggers visited per story by the hover-content check. */
const MAX_HOVER_TRIGGERS = 6;
/** How long hover content may take to open: a Tooltip waits 700 ms. */
const REVEAL_TIMEOUT = 1200;

function exceptionsFor(context, parameters) {
  const a11y = parameters?.a11y ?? {};
  const skip = a11y.disable === true || a11y.test === "off";
  if (skip && !a11y.reason) {
    throw new Error(
      `${context.id}: parameters.a11y disables axe without an a11y.reason`,
    );
  }
  const disabled = (a11y.config?.rules ?? []).filter(
    (rule) => rule.enabled === false,
  );
  const unexplained = disabled.filter((rule) => !rule.reason);
  if (unexplained.length > 0) {
    throw new Error(
      `${context.id}: a11y.config.rules disables ${unexplained
        .map((rule) => rule.id)
        .join(", ")} without a reason`,
    );
  }
  for (const key of ["motion", "focus", "hover"]) {
    if (a11y[key] !== undefined && !a11y[key]?.reason) {
      throw new Error(`${context.id}: parameters.a11y.${key} needs a reason`);
    }
  }
  const expected = a11y.expect ?? [];
  if (expected.length > 0 && !a11y.reason) {
    throw new Error(`${context.id}: parameters.a11y.expect needs an a11y.reason`);
  }
  return {
    allowFocus: Boolean(a11y.focus),
    allowHover: Boolean(a11y.hover),
    allowMotion: Boolean(a11y.motion),
    disabledRules: disabled.map((rule) => rule.id),
    expected,
    skip,
  };
}

/** Waits (at most 1s) for finite animations so axe sees settled colours. */
async function settle(page) {
  await page.evaluate(async () => {
    const finite = document
      .getAnimations()
      .filter((animation) => animation.effect?.getTiming().iterations !== Infinity)
      .map((animation) => animation.finished.catch(() => undefined));
    await Promise.race([
      Promise.all(finite),
      new Promise((resolve) => setTimeout(resolve, 1000)),
    ]);
    await new Promise((resolve) => requestAnimationFrame(() => resolve()));
  });
}

/** Switches the addon-themes global and waits for the class on <html>. */
async function setTheme(page, theme) {
  const isDark = theme === "dark";
  const current = await page.evaluate(() =>
    document.documentElement.classList.contains("dark"),
  );
  if (current === isDark) return;
  await page.evaluate((next) => {
    window.__STORYBOOK_ADDONS_CHANNEL__.emit("updateGlobals", {
      globals: { theme: next },
    });
  }, theme);
  await page.waitForFunction(
    (dark) => document.documentElement.classList.contains("dark") === dark,
    isDark,
    { timeout: 5000 },
  );
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

/** Turns the glass material off (solid) or back on, as apps do with `data-glass`. */
async function setMaterial(page, material) {
  await page.evaluate((next) => {
    if (next === "solid") document.documentElement.dataset.glass = "off";
    else delete document.documentElement.dataset.glass;
  }, material);
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => resolve())),
  );
}

/**
 * Endless animations a story would run under `prefers-reduced-motion: reduce`.
 * In test mode Storybook adds a style that pauses every animation; it is
 * switched off while the story's own CSS decides (`animation-play-state`).
 */
async function endlessAnimations(page) {
  return page.evaluate(() => {
    const pauseSheets = [...document.querySelectorAll("style")]
      .filter((node) =>
        /animation-play-state:\s*paused\s*!important/.test(node.textContent ?? ""),
      )
      .map((node) => node.sheet)
      .filter((sheet) => sheet && !sheet.disabled);
    for (const sheet of pauseSheets) sheet.disabled = true;
    try {
      return document
        .getAnimations()
        .filter((animation) => {
          if (animation.effect?.getTiming().iterations !== Infinity) return false;
          const target = animation.effect?.target;
          if (!(target instanceof Element)) return animation.playState === "running";
          if (target.closest('[data-motion="essential"]')) return false;
          return (
            getComputedStyle(target).animationPlayState.split(",")[0].trim() ===
            "running"
          );
        })
        .map((animation) => {
          const target = animation.effect?.target;
          const name = animation.animationName ?? animation.id ?? "animation";
          const where =
            target instanceof Element
              ? target.outerHTML.slice(0, 120)
              : "unknown target";
          return `${name} on ${where}`;
        });
    } finally {
      for (const sheet of pauseSheets) sheet.disabled = false;
    }
  });
}

/**
 * Tabs through the story and returns the stops whose look does not change
 * between focused and blurred (no outline, ring, border or fill change).
 */
async function invisibleFocusStops(page) {
  const missing = [];
  const seen = new Set();
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });
  for (let index = 0; index < MAX_TAB_STOPS; index += 1) {
    await page.keyboard.press("Tab");
    const stop = await page.evaluate(() => {
      const element = document.activeElement;
      const root = document.querySelector("#storybook-root");
      if (!(element instanceof HTMLElement) || !root?.contains(element)) {
        return null;
      }
      const snapshot = () => {
        const parts = [];
        for (const node of [element, element.parentElement]) {
          if (!node) continue;
          const style = getComputedStyle(node);
          parts.push(
            style.outlineStyle === "none" ? "none" : `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}`,
            style.boxShadow,
            style.borderColor,
            style.backgroundColor,
            style.color,
            style.textDecorationLine,
          );
        }
        return parts.join("|");
      };
      const focused = snapshot();
      const key = element.outerHTML.slice(0, 160);
      element.blur();
      const blurred = snapshot();
      element.focus({ focusVisible: true, preventScroll: true });
      return { key, visible: focused !== blurred };
    });
    if (!stop || seen.has(stop.key)) break;
    seen.add(stop.key);
    if (!stop.visible) missing.push(stop.key);
  }
  return missing;
}

/**
 * Installs `window.__a11yHover` in the story: marks hover triggers and tells
 * which content became visible since a baseline. Runs in the page.
 */
function installHoverProbe() {
  /** Focusable by Tab, or by arrow keys in a roving group (`tabindex="-1"`). */
  const FOCUSABLE =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex], [contenteditable="true"]';
  const DISCLOSURE = '[aria-expanded], [aria-haspopup]:not([aria-haspopup="false"])';
  const HOVER_PROP = /^on(?:Mouse|Pointer)(?:Enter|Over|Move)$/;
  let baseline = new Set();
  let pointed = null;
  const visible = (element) => {
    if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
      return false;
    }
    const box = element.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
  };
  /**
   * Visible elements, less the ui-sdk live-region announcer: a visually hidden
   * status that a pending announcement can mount at any time, never content.
   */
  const shown = () =>
    [...document.body.querySelectorAll("*")].filter(
      (element) =>
        !["SCRIPT", "STYLE"].includes(element.tagName) &&
        !element.closest("[data-ui-sdk-announcer]") &&
        visible(element),
    );
  const hasHoverProp = (element) => {
    const key = Object.keys(element).find((name) => name.startsWith("__reactProps$"));
    return key !== undefined && Object.keys(element[key] ?? {}).some((name) => HOVER_PROP.test(name));
  };
  const namedByTooltip = (element) =>
    ["aria-describedby", "aria-labelledby"].some((attribute) =>
      (element.getAttribute(attribute) ?? "")
        .split(/\s+/)
        .some((id) => id && document.getElementById(id)?.getAttribute("role") === "tooltip"),
    );
  window.__a11yHover = {
    /** Marks up to `max` triggers `data-a11y-hover="<n>"` and returns how many. */
    mark(max) {
      const root = document.querySelector("#storybook-root");
      const triggers = [...(root?.querySelectorAll("*") ?? [])]
        .filter(
          (element) =>
            visible(element) &&
            (hasHoverProp(element) ||
              element.matches(
                '[data-slot="tooltip-trigger"], [data-slot="hover-card-trigger"]',
              ) ||
              namedByTooltip(element)),
        )
        .slice(0, max);
      triggers.forEach((element, index) => element.setAttribute("data-a11y-hover", String(index)));
      return triggers.length;
    },
    unmark() {
      for (const element of document.querySelectorAll("[data-a11y-hover]")) {
        element.removeAttribute("data-a11y-hover");
      }
    },
    baseline() {
      baseline = new Set(shown());
    },
    /**
     * Outermost elements with content that became visible since the
     * baseline, as `{ html, text }` (text trimmed, spaces collapsed).
     */
    revealed() {
      const fresh = shown().filter((element) => !baseline.has(element));
      const set = new Set(fresh);
      return fresh
        .filter((element) => !set.has(element.parentElement))
        .filter(
          (element) =>
            (element.textContent ?? "").trim() !== "" || element.matches("img, svg, [role]"),
        )
        .map((element) => ({
          html: element.outerHTML.replace(/\s+/g, " ").slice(0, 100),
          text: (element.textContent ?? "").replace(/\s+/g, " ").trim(),
        }));
    },
    /** Remembers the innermost element under the pointer, while hovering. */
    point() {
      pointed = [...document.querySelectorAll(":hover")].at(-1) ?? null;
    },
    /**
     * Focuses what the pointer was on while hovering, or the focusable
     * element around it: that element owns the content shown (hovering a map
     * lands on one of its markers, and a marker overlapping another takes its
     * pointer). Else the trigger, or the focusable element around it, or the
     * disclosure (else the first focusable element) inside it. Returns "none"
     * when nothing takes focus, "disclosure" when the target opens its
     * content by Enter (`aria-expanded` or `aria-haspopup`), or "focus".
     */
    focus(index) {
      const trigger = document.querySelector(`[data-a11y-hover="${index}"]`);
      const underPointer = pointed?.closest(FOCUSABLE);
      pointed = null;
      const target =
        underPointer ??
        trigger?.closest(FOCUSABLE) ??
        [...(trigger?.querySelectorAll(FOCUSABLE) ?? [])].find((element) =>
          element.matches(DISCLOSURE),
        ) ??
        trigger?.querySelector(FOCUSABLE);
      if (!(target instanceof HTMLElement || target instanceof SVGElement)) return "none";
      target.focus({ focusVisible: true });
      if (document.activeElement !== target) return "none";
      return target.matches(DISCLOSURE) ? "disclosure" : "focus";
    },
    describe(index) {
      const trigger = document.querySelector(`[data-a11y-hover="${index}"]`);
      return (trigger?.outerHTML ?? "").replace(/ data-a11y-hover="\d+"/, "").slice(0, 120);
    },
  };
}

/**
 * Waits until hover or focus content shows, and returns it (none: []). With
 * `wanted` (the texts hover revealed), only content showing one of those
 * texts counts, so a disclosure that opens something else does not pass for
 * its hover-only tooltip. Text, not the element, so a portal that mounts the
 * content again still matches.
 */
async function waitForReveal(page, wanted = []) {
  return page
    .waitForFunction((texts) => {
      const revealed = window.__a11yHover
        .revealed()
        .filter(
          (item) =>
            texts.length === 0 ||
            texts.some((text) => item.text === text || item.text.includes(text)),
        );
      return revealed.length > 0 ? revealed : false;
    }, wanted, { timeout: REVEAL_TIMEOUT })
    .then((handle) => handle.jsonValue(), () => []);
}

/**
 * Moves the pointer away, presses Escape (which also makes the next focus a
 * keyboard focus), blurs, and waits for what was shown to close.
 */
async function resetHover(page) {
  await page.mouse.move(0, 0);
  await page.keyboard.press("Escape");
  await page.evaluate(() => {
    const active = document.activeElement;
    if (active instanceof HTMLElement || active instanceof SVGElement) active.blur();
  });
  await page
    .waitForFunction(() => window.__a11yHover.revealed().length === 0, null, {
      timeout: REVEAL_TIMEOUT,
    })
    .catch(() => undefined);
  await page.evaluate(() => window.__a11yHover.baseline());
}

/**
 * WCAG 1.4.13: hovers each trigger; content it shows must close on Escape and
 * must also show by keyboard: on focus, or on Enter for a disclosure trigger.
 */
async function hoverContentFindings(page) {
  await page.addScriptTag({ content: `(${installHoverProbe})()` });
  const count = await page.evaluate(
    (max) => window.__a11yHover.mark(max),
    MAX_HOVER_TRIGGERS,
  );
  const findings = [];
  await page.evaluate(() => window.__a11yHover.baseline());
  try {
    for (let index = 0; index < count; index += 1) {
      const trigger = `[data-a11y-hover="${index}"]`;
      await resetHover(page);
      const hovered = await page
        .locator(trigger)
        .hover({ force: true, timeout: 1000 })
        .then(() => true, () => false);
      if (!hovered) continue;
      const content = await waitForReveal(page);
      if (content.length === 0) continue;
      await page.evaluate(() => window.__a11yHover.point());
      const shown = content[0].html;
      const texts = content.map((item) => item.text).filter(Boolean);
      const where = await page.evaluate((at) => window.__a11yHover.describe(at), index);
      await page.keyboard.press("Escape");
      const dismissed = await page
        .waitForFunction(() => window.__a11yHover.revealed().length === 0, null, {
          timeout: REVEAL_TIMEOUT,
        })
        .then(() => true, () => false);
      if (!dismissed) {
        findings.push({
          id: "hover-dismiss",
          line: `  [hover content] hover-dismiss: Escape does not close ${shown}, shown on hover of ${where}`,
        });
      }
      await resetHover(page);
      const focus = await page.evaluate((at) => window.__a11yHover.focus(at), index);
      let byKeyboard = focus === "none" ? [] : await waitForReveal(page, texts);
      if (byKeyboard.length === 0 && focus === "disclosure") {
        await page.keyboard.press("Enter");
        byKeyboard = await waitForReveal(page, texts);
      }
      if (byKeyboard.length === 0) {
        findings.push({
          id: "hover-only",
          line: `  [hover content] hover-only: ${shown} shows on hover of ${where} but not by keyboard${focus === "none" ? " (nothing there takes focus)" : ""}`,
        });
      }
    }
  } finally {
    await resetHover(page).catch(() => undefined);
    await page.evaluate(() => window.__a11yHover.unmark());
  }
  const seen = new Set();
  return findings.filter((finding) => {
    const key = finding.line.replace(/, shown on hover of .*| shows on hover of .*/, "");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function runAxe(page, disabledRules) {
  if (!(await page.evaluate(() => Boolean(window.axe)))) {
    await page.addScriptTag({ content: axe.source });
  }
  return page.evaluate(
    async ({ disabled, tags }) => {
      const result = await window.axe.run(document, {
        resultTypes: ["violations"],
        rules: Object.fromEntries(disabled.map((id) => [id, { enabled: false }])),
        runOnly: { type: "tag", values: tags },
      });
      return result.violations.map((violation) => ({
        help: violation.help,
        id: violation.id,
        impact: violation.impact,
        nodes: violation.nodes.map((node) => ({
          html: node.html.slice(0, 160),
          summary: (node.failureSummary ?? "").replace(/\s+/g, " ").slice(0, 240),
          target: node.target.join(" "),
        })),
      }));
    },
    { disabled: disabledRules, tags: AXE_TAGS },
  );
}

/** One finding per axe violation: its rule id and the report lines. */
function formatViolations(theme, violations) {
  return violations.map((violation) => ({
    id: violation.id,
    line: [
      `  [${theme}] ${violation.id} (${violation.impact}): ${violation.help}`,
      ...violation.nodes
        .slice(0, 5)
        .map((node) => `    ${node.target} — ${node.summary || node.html}`),
    ].join("\n"),
  }));
}

async function checkA11y(page, context) {
  const storyContext = await getStoryContext(page, context);
  const { allowFocus, allowHover, allowMotion, disabledRules, expected, skip } =
    exceptionsFor(context, storyContext.parameters);
  if (skip) return;
  const disabled = [...PAGE_LEVEL_RULES, ...disabledRules];
  const initialTheme = (await page.evaluate(() =>
    document.documentElement.classList.contains("dark"),
  ))
    ? "dark"
    : "light";
  const findings = [];
  try {
    for (const theme of THEMES) {
      await setTheme(page, theme);
      for (const material of MATERIALS) {
        await setMaterial(page, material);
        await settle(page);
        const violations = await runAxe(page, disabled);
        findings.push(...formatViolations(`${theme} ${material}`, violations));
      }
    }
  } finally {
    await setMaterial(page, "glass");
    await setTheme(page, initialTheme);
  }
  if (!allowMotion) {
    const endless = await endlessAnimations(page);
    findings.push(
      ...endless.map((entry) => ({
        id: "reduced-motion",
        line: `  [reduced motion] endless animation still runs: ${entry}`,
      })),
    );
  }
  if (!allowFocus) {
    const invisible = await invisibleFocusStops(page);
    findings.push(
      ...invisible.map((entry) => ({
        id: "focus-visible",
        line: `  [focus visible] no visible focus change on ${entry}`,
      })),
    );
  }
  if (!allowHover) {
    findings.push(...(await hoverContentFindings(page)));
  }
  const report = findings.map((finding) => finding.line).join("\n");
  if (expected.length > 0) {
    const found = new Set(findings.map((finding) => finding.id));
    const missed = expected.filter((id) => !found.has(id));
    if (missed.length > 0) {
      throw new Error(
        `Planted story ${context.id} no longer fails the gate on ${missed.join(", ")}: the check for it is broken.\n${report}`,
      );
    }
    const extra = [...found].filter((id) => !expected.includes(id));
    if (extra.length > 0) {
      throw new Error(
        `Planted story ${context.id} also fails on ${extra.join(", ")}, which its a11y.expect does not list: keep each planted story to its own mistake.\n${report}`,
      );
    }
    console.log(`Planted story ${context.id} fails the gate as expected:\n${report}`);
    return;
  }
  if (findings.length > 0) {
    throw new Error(`Accessibility violations in ${context.id}:\n${report}`);
  }
}

/** @type {import('@storybook/test-runner').TestRunnerConfig} */
const config = {
  async preVisit(page, context) {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const errors = [];
    const warnings = [];
    pageConsoleErrors.set(context.id, errors);
    pageConsoleWarnings.set(context.id, warnings);
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        errors.push(msg.text());
      }
      if (msg.type() === "warning") {
        const text = msg.text();
        if (
          text.includes("Warning:") ||
          text.includes("Each child in a list") ||
          text.includes("validateDOMNesting") ||
          text.includes("aria-") ||
          text.includes("Unknown prop")
        ) {
          warnings.push(text);
        }
      }
    });
  },
  async postVisit(page, context) {
    const errors = pageConsoleErrors.get(context.id) ?? [];
    const warnings = pageConsoleWarnings.get(context.id) ?? [];
    pageConsoleErrors.delete(context.id);
    pageConsoleWarnings.delete(context.id);

    if (errors.length > 0) {
      throw new Error(
        `Console errors in ${context.id}:\n${errors.join("\n")}`,
      );
    }

    if (warnings.length > 0) {
      throw new Error(
        `React warnings in ${context.id}:\n${warnings.join("\n")}`,
      );
    }

    await checkA11y(page, context);
  },
};

export default config;
