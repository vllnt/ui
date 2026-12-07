import { createRequire } from "node:module";

import { expect, test } from "@playwright/experimental-ct-react";
import type { AxeResults } from "axe-core";
import type { Locator, Page } from "playwright";

import { GlassA11yFixture } from "./glass-a11y.visual.fixture";

const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
test.describe.configure({ mode: "parallel" });
const preferences = [
  { name: "prefers-reduced-transparency", value: "reduce" },
  { name: "prefers-contrast", value: "more" },
  { name: "forced-colors", value: "active" },
  { name: "prefers-reduced-motion", value: "reduce" },
] as const;

type Mode = "default" | (typeof preferences)[number]["name"];

/** CDP covers reduced transparency; explicitly reset every other preference. */
async function emulate(page: Page, mode: Mode, dark: boolean) {
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setEmulatedMedia", {
    features: [
      { name: "prefers-color-scheme", value: dark ? "dark" : "light" },
      ...preferences.map(({ name, value }) => ({
        name,
        value:
          name === mode
            ? value
            : name === "forced-colors"
              ? "none"
              : "no-preference",
      })),
    ],
  });
  await page.evaluate((isDark) => {
    document.documentElement.classList.toggle("dark", isDark);
    document.documentElement.lang = "en";
    document.title = "Glass accessibility";
  }, dark);
  const active = await page.evaluate(
    (features) =>
      features.map(
        ({ name, value }) => matchMedia(`(${name}: ${value})`).matches,
      ),
    preferences,
  );
  expect(active).toEqual(preferences.map(({ name }) => name === mode));
  expect(
    await page.evaluate(
      () => matchMedia("(prefers-color-scheme: dark)").matches,
    ),
  ).toBe(dark);
}

/** Read the painted gradients, not just the custom properties that feed them. */
async function surface(locator: Locator) {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas readback is unavailable");
    const alpha = (color: string) => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      return (context.getImageData(0, 0, 1, 1).data[3] ?? 0) / 255;
    };
    const colors =
      style.backgroundImage.match(/(?:rgba?|oklch|oklab|color)\([^)]*\)/g) ??
      [];
    return {
      backdrop: style.backdropFilter,
      backgroundAlpha: alpha(style.backgroundColor),
      border: style.borderTopColor,
      borderStyle: style.borderTopStyle,
      borderWidth: Number.parseFloat(style.borderTopWidth),
      color: style.color,
      background: style.backgroundColor,
      gradientAlphas: colors.map(alpha),
      opacity: style.opacity,
      sheen: Number(style.getPropertyValue("--material-glass-sheen-opacity")),
    };
  });
}

/** Shared by the matrix and its deliberately broken fallback. */
async function fallbackFailures(locator: Locator, forced: boolean) {
  const actual = await surface(locator);
  const failures: string[] = [];
  if (actual.backdrop !== "none") failures.push("backdrop-filter");
  if (actual.opacity !== "1") failures.push("opacity");
  if (actual.sheen !== 0) failures.push("sheen");
  if (forced) {
    if (actual.backgroundAlpha !== 1) failures.push("opaque background");
    if (actual.color === actual.background) failures.push("visible text");
    if (
      actual.border === actual.background ||
      actual.borderStyle === "none" ||
      actual.borderWidth < 1
    ) {
      failures.push("visible border");
    }
  } else {
    if (
      actual.gradientAlphas.length !== 5 ||
      actual.gradientAlphas.slice(-2).some((alpha) => alpha !== 1)
    ) {
      failures.push("opaque tint");
    }
    if (actual.gradientAlphas.slice(0, 3).some((alpha) => alpha !== 0)) {
      failures.push("painted sheen");
    }
  }
  return failures;
}

/** Shared by active glass cases and the missing-background negative control. */
async function glassFailures(locator: Locator) {
  const actual = await surface(locator);
  const failures: string[] = [];
  if (!actual.backdrop.includes("blur(20px)")) failures.push("backdrop-filter");
  if (actual.gradientAlphas.length !== 5) failures.push("gradient stops");
  if (!actual.gradientAlphas.slice(-2).every((alpha) => alpha < 1)) {
    failures.push("translucent tint");
  }
  if (actual.sheen <= 0) failures.push("sheen");
  return failures;
}

async function axeViolations(page: Page) {
  await page.addScriptTag({ path: axePath });
  return page.evaluate(async () => {
    const axe: {
      run: (context: Element, options: object) => Promise<AxeResults>;
    } = Reflect.get(window, "axe");
    const results = await axe.run(document.body, {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
      },
    });
    return results.violations.map(({ id, nodes }) => ({
      id,
      targets: nodes.map(({ target }) => target),
    }));
  });
}

for (const dark of [false, true]) {
  for (const mode of [
    "default",
    ...preferences.map(({ name }) => name),
  ] as const) {
    test(`${dark ? "dark" : "light"} / ${mode} / absent, off, on`, async ({
      mount,
      page,
    }) => {
      await emulate(page, mode, dark);
      for (const glass of [undefined, "off", "on"] as const) {
        await test.step(`data-glass=${glass ?? "absent"}`, async () => {
          await page.evaluate((value) => {
            if (value === undefined)
              delete document.documentElement.dataset.glass;
            else document.documentElement.dataset.glass = value;
          }, glass);
          const mounted = await mount(<GlassA11yFixture />);
          const overlay = page.getByTestId("overlay");
          await expect(overlay).toBeVisible();
          expect(
            await overlay.evaluate((element) =>
              element.closest('[data-testid="glass-fixture"]'),
            ),
          ).toBeNull();
          await overlay.evaluate(async (element) => {
            await Promise.all(
              element.getAnimations().map((animation) => animation.finished),
            );
          });
          const fallback =
            mode !== "default" && mode !== "prefers-reduced-motion";
          for (const id of [
            "inherited",
            "local",
            "solid",
            "nested-solid",
            "liquid",
            "overlay",
          ]) {
            const flat =
              fallback ||
              glass === "off" ||
              id === "solid" ||
              id === "nested-solid" ||
              (glass === undefined && (id === "inherited" || id === "overlay"));
            const locator = page.getByTestId(id);
            if (flat) {
              expect(
                await fallbackFailures(locator, mode === "forced-colors"),
                id,
              ).toEqual([]);
            } else {
              expect(await glassFailures(locator), id).toEqual([]);
            }
          }
          const sheen = page
            .getByTestId("liquid")
            .locator(':scope > [aria-hidden="true"]');
          if (fallback || glass === "off")
            await expect(sheen).toHaveCSS("background-image", "none");
          else
            await expect(sheen).toHaveCSS("background-image", /linear-gradient/);
          await expect(sheen).toHaveCSS("opacity", "1");
          await expect(sheen).toHaveCSS(
            "animation-name",
            mode === "prefers-reduced-motion" ? "none" : "vllnt-liquid-shift",
          );
          expect(
            await sheen.evaluate(
              (element) =>
                element
                  .getAnimations()
                  .filter(({ playState }) => playState === "running").length,
            ),
          ).toBe(mode === "prefers-reduced-motion" ? 0 : 1);
          expect(await axeViolations(page)).toEqual([]);
          await mounted.unmount();
        });
      }
    });
  }
}

test("planted broken fallback is rejected by the same computed-style check", async ({
  mount,
  page,
}) => {
  await emulate(page, "prefers-reduced-transparency", false);
  await mount(<GlassA11yFixture broken />);
  const failures = await fallbackFailures(page.getByTestId("inherited"), false);
  expect(failures).toContain("backdrop-filter");
  expect(failures).toContain("opaque tint");
});

test("planted missing glass background is rejected by the same computed-style check", async ({
  mount,
  page,
}) => {
  await emulate(page, "default", false);
  await mount(<GlassA11yFixture missingBackground />);
  const local = page.getByTestId("local");
  expect((await surface(local)).gradientAlphas).toEqual([]);
  expect(await glassFailures(local)).toContain("gradient stops");
});
