import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

import { build } from "esbuild";
import { chromium } from "playwright";
import postcss from "postcss";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { Badge } from "../../src/components/atoms/badge/badge.tsx";
import { badgeRecipe } from "../../src/components/atoms/badge/badge.recipe.ts";
import reactTailwindConfig from "../../tailwind.config.ts";
import {
  assertBadgeInputs,
  buildRendererStyles,
  bundleBadgeResolver,
} from "./build.ts";
import { resolveBadgeStyles } from "./resolve-badge.ts";
import { compileStyles } from "./styles.ts";

type StyleProps = NonNullable<Parameters<typeof resolveBadgeStyles>[0]>;

const uiDirectory = resolve(import.meta.dirname, "../..");
function variantValues<T extends string>(variants: Record<T, string>) {
  return [
    undefined,
    ...Object.keys(variants).filter((key): key is T =>
      Object.hasOwn(variants, key),
    ),
  ];
}

function* badgeCases(): Generator<StyleProps> {
  const { border, size, tone, variant } = badgeRecipe.variants;
  const surfaces = [...variantValues(tone), null].flatMap((tone) =>
    [...variantValues(variant), null].map((variant) => ({ tone, variant })),
  );
  const details = [undefined, false, true].flatMap((dot) =>
    variantValues(size).flatMap((size) =>
      variantValues(border).map((border) => ({ border, dot, size })),
    ),
  );
  for (const surface of surfaces) {
    for (const detail of details) {
      yield { ...surface, ...detail };
    }
  }
}

function reactClasses(props: StyleProps) {
  const markup = renderToStaticMarkup(createElement(Badge, props, "Active"));
  const [rootClass, dotClass, extra] = Array.from(
    markup.matchAll(/\bclass="([^"]*)"/g),
    (attribute) => attribute[1],
  );
  assert.ok(rootClass);
  assert.equal(extra, undefined);
  return { rootClass, dotClass };
}

test("matches React's ordered classes across every Badge recipe axis and caller overrides", () => {
  const override =
    "bg-accent text-accent-foreground border-input px-4 text-lg focus:ring-4 caller-class";
  let cases = 0;

  for (const style of badgeCases()) {
    for (const className of [undefined, override]) {
      const props = { ...style, className };
      assert.deepEqual(
        resolveBadgeStyles(props),
        reactClasses(props),
        JSON.stringify(props),
      );
      cases++;
    }
  }
  console.log(`Compared ${cases} ordered class pairs.`);
});

test("preserves Badge's surface, decoration and caller class precedence", () => {
  const success = resolveBadgeStyles({ tone: "success", dot: true });
  assert.match(success.rootClass, /\bbg-secondary\b/);
  assert.equal(
    success.dotClass,
    "size-1.5 shrink-0 rounded-full bg-current text-success",
  );

  const tinted = resolveBadgeStyles({
    tone: "danger-tint",
    variant: "secondary",
    dot: true,
  });
  assert.match(tinted.rootClass, /\bbg-destructive\/10\b/);
  assert.doesNotMatch(tinted.rootClass, /\bbg-secondary\b/);
  assert.equal(
    tinted.dotClass,
    "size-1.5 shrink-0 rounded-full bg-current text-destructive",
  );

  const overridden = resolveBadgeStyles({
    tone: "danger-solid",
    className: "bg-accent custom",
    dot: true,
  });
  assert.ok(overridden.rootClass.endsWith("bg-accent custom"));
  assert.doesNotMatch(overridden.rootClass, /\bbg-destructive\b/);
  assert.equal(
    overridden.dotClass,
    "size-1.5 shrink-0 rounded-full bg-current",
  );
  assert.equal(resolveBadgeStyles().dotClass, undefined);
});

test("bundles only the allowed neutral sources and rejects an injected React module", async () => {
  const source = await bundleBadgeResolver();
  const bundle = await import(
    "data:text/javascript;base64," + Buffer.from(source).toString("base64")
  );
  assert.deepEqual(
    bundle.resolveBadgeStyles({ dot: true, tone: "danger-tint" }),
    resolveBadgeStyles({
      dot: true,
      tone: "danger-tint",
    }),
  );

  const reactBadgePath = "src/components/atoms/badge/badge.tsx";
  const { metafile } = await build({
    absWorkingDir: uiDirectory,
    bundle: true,
    entryPoints: ["scripts/renderers/resolve-badge.ts"],
    inject: [reactBadgePath],
    metafile: true,
    write: false,
  });
  assert.throws(
    () => assertBadgeInputs(metafile),
    /Forbidden Badge resolver build inputs:.*badge\.tsx/,
  );
});

function rulesForSelector(stylesheet: postcss.Root, selector: string) {
  const rules: string[] = [];
  stylesheet.walkRules((rule) => {
    const matching = rule.selectors.filter(
      (part) => part === selector || part.startsWith(selector + ":"),
    );
    if (!matching.length) return;
    const scopes: string[] = [];
    for (
      let scope = rule.parent;
      scope?.type === "atrule";
      scope = scope.parent
    ) {
      scopes.unshift(scope.name + " " + scope.params);
    }
    for (const part of matching) {
      const declarations = rule.nodes.map((node) => node.toString()).join(";");
      rules.push([...scopes, part, declarations].join("\n"));
    }
  });
  return rules;
}

function assertUtilityParity(
  renderer: postcss.Root,
  react: postcss.Root,
  selectors: readonly string[],
) {
  for (const selector of selectors) {
    const expected = rulesForSelector(react, selector);
    assert.notEqual(
      expected.length,
      0,
      "React CSS has no rule for " + selector,
    );
    assert.deepEqual(
      rulesForSelector(renderer, selector),
      expected,
      "Renderer CSS differs for " + selector,
    );
  }
}

test("builds standalone CSS within budget with React utility parity and live theme scopes", async (context) => {
  const scratch = await mkdtemp(join(tmpdir(), "renderer-styles-"));
  context.after(() => rm(scratch, { recursive: true, force: true }));
  console.log(await buildRendererStyles(scratch));

  const css = await readFile(join(scratch, "styles.css"), "utf8");
  const reactCss = await compileStyles(reactTailwindConfig);
  const renderer = postcss.parse(css);
  const react = postcss.parse(reactCss);
  renderer.walkAtRules(/^(import|tailwind)$/, (rule) => {
    assert.fail("Standalone CSS contains an unexpanded @" + rule.name);
  });
  for (const notice of [
    "LICENSE",
    "THIRD_PARTY_NOTICES.md",
    "TAILWIND_LICENSE",
  ]) {
    assert.match(
      await readFile(join(scratch, notice), "utf8"),
      /permission|license/i,
    );
  }

  const browser = await chromium.launch();
  context.after(() => browser.close());
  const page = await browser.newPage();
  const utilityClasses = new Set<string>();
  for (const props of badgeCases()) {
    const { rootClass, dotClass } = reactClasses(props);
    for (const token of rootClass.split(" ")) utilityClasses.add(token);
    for (const token of dotClass?.split(" ") ?? []) utilityClasses.add(token);
  }
  const selectors = await page.evaluate(
    (classes) => classes.map((token) => "." + CSS.escape(token)),
    [...utilityClasses],
  );
  assertUtilityParity(renderer, react, selectors);
  console.log(
    `Compared ${selectors.length} utility selectors against independently compiled React CSS.`,
  );

  const missingUtility = renderer.clone();
  const missingSelector = ".focus\\:ring-offset-2";
  missingUtility.walkRules((rule) => {
    if (rule.selector.startsWith(missingSelector + ":")) rule.remove();
  });
  assert.throws(
    () => assertUtilityParity(missingUtility, react, [missingSelector]),
    /Renderer CSS differs/,
  );

  const { rootClass, dotClass } = resolveBadgeStyles({
    dot: true,
    tone: "neutral",
  });
  await page.setContent(
    '<span id="badge" class="' +
      rootClass +
      '"><span id="dot" class="' +
      dotClass +
      '" aria-hidden="true"></span>Active</span>',
  );
  await page.addStyleTag({ content: css });
  const badge = page.locator("#badge");
  await badge.evaluate((element) => {
    element.style.transitionProperty = "none";
  });
  const state = () =>
    page.evaluate(() => {
      const root = document.documentElement;
      const badge = getComputedStyle(document.getElementById("badge") ?? root);
      const dot = getComputedStyle(document.getElementById("dot") ?? root);
      const body = getComputedStyle(document.body);
      return {
        background: body.backgroundColor,
        badgeBackground: badge.backgroundColor,
        border: badge.borderTopWidth,
        boxSizing: badge.boxSizing,
        display: badge.display,
        dotColor: dot.color,
        font: badge.fontFamily,
        glassBlur: badge.getPropertyValue("--vllnt-glass-backdrop").trim(),
        transitionDuration: badge.transitionDuration,
        width: dot.width,
      };
    });
  const light = await state();
  assert.equal(light.background, "oklch(1 0 0)");
  assert.equal(light.border, "1px");
  assert.equal(light.boxSizing, "border-box");
  assert.equal(light.display, "inline-flex");
  assert.match(light.font, /JetBrains Mono/);
  assert.equal(light.glassBlur, "none");
  assert.equal(light.width, "6px");

  await page.evaluate(() => document.documentElement.classList.add("dark"));
  const dark = await state();
  assert.equal(dark.background, "oklch(0 0 0)");
  assert.notEqual(dark.badgeBackground, dark.background);
  assert.notEqual(dark.dotColor, light.dotColor);

  await badge.evaluate((element) => {
    element.style.setProperty("--secondary", "0.5 0 0");
    element.setAttribute("data-glass", "on");
  });
  assert.equal((await state()).badgeBackground, "oklch(0.5 0 0)");
  assert.equal((await state()).glassBlur, "");
  await page.emulateMedia({ contrast: "more" });
  assert.equal((await state()).glassBlur, "none");
  await page.emulateMedia({
    contrast: "no-preference",
    forcedColors: "active",
  });
  assert.equal((await state()).glassBlur, "none");
  await page.emulateMedia({ forcedColors: "none", reducedMotion: "reduce" });
  await page.evaluate(() =>
    document.documentElement.setAttribute("data-glass", "off"),
  );
  assert.equal((await state()).glassBlur, "none");
  await page.evaluate(() =>
    document.documentElement.removeAttribute("data-glass"),
  );
  await badge.evaluate((element) => {
    element.classList.add("transition-all");
    element.style.transitionDuration = "1s";
    document.body.setAttribute("data-material", "solid");
  });
  assert.ok(Number.parseFloat((await state()).transitionDuration) < 0.001);
  assert.equal((await state()).glassBlur, "none");
});
