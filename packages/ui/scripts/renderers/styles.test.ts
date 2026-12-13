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
import budgets from "./budgets.json" with { type: "json" };
import {
  assertBadgeInputs,
  buildRendererStyles,
  bundleBadgeResolver,
} from "./build.ts";
import { resolveBadgeStyles } from "./resolve-badge.ts";
import { checkRendererCssSize } from "./size.ts";
import { compileStyles } from "./styles.ts";
import { cssAtGrowth } from "./targets/wc/build.ts";

type StyleProps = NonNullable<Parameters<typeof resolveBadgeStyles>[0]>;

test("uses the recorded CSS baseline for both growth boundaries when current size drifts", () => {
  const { baselineBytes, maxGrowthBytes } = budgets.css;
  const rule = 'span::before{content:"é"}';
  for (const offset of [-1, 1]) {
    const css = rule + " ".repeat(baselineBytes + offset - Buffer.byteLength(rule));
    const accepted = cssAtGrowth(css, maxGrowthBytes);
    const rejected = cssAtGrowth(css, maxGrowthBytes + 1);
    assert.equal(Buffer.byteLength(accepted), baselineBytes + maxGrowthBytes);
    assert.equal(Buffer.byteLength(rejected), baselineBytes + maxGrowthBytes + 1);
    assert.doesNotThrow(() => checkRendererCssSize(accepted));
    assert.throws(() => checkRendererCssSize(rejected), /CSS grew by more than 512 B/);
  }
});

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
  const { code } = await bundleBadgeResolver();
  const bundle = await import(
    "data:text/javascript;base64," + Buffer.from(code).toString("base64")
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

function enclosingConditions(rule: postcss.Rule) {
  const conditions: string[] = [];
  for (
    let scope = rule.parent;
    scope?.type === "atrule";
    scope = scope.parent
  ) {
    conditions.unshift(`@${scope.name} ${scope.params}`);
  }
  return conditions;
}

function addTokenReferences(value: string, tokens: Set<string>) {
  for (const [, name] of value.matchAll(/\bvar\(\s*(--[\w-]+)\s*(?=[,)])/g)) {
    if (name) tokens.add(name);
  }
}

function rulesForSelector(
  stylesheet: postcss.Root,
  selector: string,
  tokens?: Set<string>,
) {
  const rules: string[] = [];
  stylesheet.walkRules((rule) => {
    const matching = rule.selectors.filter(
      (part) => part === selector || part.startsWith(selector + ":"),
    );
    if (!matching.length) return;
    if (tokens) {
      rule.walkDecls((declaration) => {
        addTokenReferences(declaration.value, tokens);
      });
    }
    const conditions = enclosingConditions(rule);
    const declarations = rule.nodes.map((node) => node.toString()).join(";");
    for (const part of matching) {
      rules.push([...conditions, part, declarations].join("\n"));
    }
  });
  return rules;
}

function assertUtilityParity(
  renderer: postcss.Root,
  react: postcss.Root,
  selectors: readonly string[],
) {
  const tokens = new Set<string>();
  for (const selector of selectors) {
    const expected = rulesForSelector(react, selector, tokens);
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
  return tokens;
}

function tokenDefinitions(stylesheet: postcss.Root) {
  const definitions = new Map<
    string,
    {
      scope: string;
      value: string;
      important: boolean;
    }[]
  >();
  stylesheet.walkRules((rule) => {
    // Shared tokens live on the document, in dark mode and in data-attribute
    // scopes. Utility and component-local overrides have their own rules.
    const scopes = rule.selectors.filter((selector) =>
      /^(?:html|body)(?![\w-])|^:root\b|^\.dark(?![\w\\-])|^\[|^\*|^::?(?:before|after|backdrop)$/.test(
        selector,
      ),
    );
    if (!scopes.length) return;
    const conditions = enclosingConditions(rule);
    rule.walkDecls(/^--/, ({ prop, value, important }) => {
      const entries = definitions.get(prop) ?? [];
      for (const selector of scopes) {
        entries.push({
          scope: [...conditions, selector].join("\n"),
          value,
          important: Boolean(important),
        });
      }
      definitions.set(prop, entries);
    });
  });
  return definitions;
}

function assertTokenParity(
  renderer: postcss.Root,
  react: postcss.Root,
  references: ReadonlySet<string>,
) {
  const expected = tokenDefinitions(react);
  const actual = tokenDefinitions(renderer);
  const tokens = new Set(references);
  for (const token of tokens) {
    const definitions = expected.get(token) ?? [];
    assert.deepEqual(
      actual.get(token) ?? [],
      definitions,
      "Renderer CSS token differs for " + token,
    );
    // Set iteration visits newly discovered references once, even across cycles.
    for (const { value } of definitions) addTokenReferences(value, tokens);
  }
  return tokens.size;
}

test("follows token aliases and fallbacks through theme and density scopes", () => {
  const react = postcss.parse(`
    :root { --surface: var(--theme-surface); }
    html[data-theme="example"] {
      --theme-surface: var(--density-surface, var(--fallback-surface));
      --fallback-surface: white;
    }
    @media (pointer: coarse) {
      [data-density="compact"] { --density-surface: black; }
    }
  `);
  const renderer = react.clone();
  const tokens = new Set(["--surface"]);
  assert.equal(assertTokenParity(renderer, react, tokens), 4);
  renderer.walkDecls("--density-surface", (declaration) => {
    declaration.remove();
  });
  assert.throws(
    () => assertTokenParity(renderer, react, tokens),
    /Renderer CSS token differs for --density-surface/,
  );
});

function badgeMarkup(id: string, props: StyleProps) {
  const { rootClass, dotClass } = resolveBadgeStyles({ ...props, dot: true });
  return (
    '<span id="' +
    id +
    '" style="transition-property:none" class="' +
    rootClass +
    '"><span data-badge-dot class="' +
    dotClass +
    '" aria-hidden="true"></span>Active</span>'
  );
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
  const tokens = assertUtilityParity(renderer, react, selectors);
  const tokenCount = assertTokenParity(renderer, react, tokens);
  console.log(
    `Compared ${selectors.length} utility selectors and ${tokenCount} referenced custom properties against independently compiled React CSS.`,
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

  const missingToken = renderer.clone();
  let removedDarkToken = false;
  missingToken.walkDecls("--destructive", (declaration) => {
    if (
      declaration.parent?.type === "rule" &&
      declaration.parent.selectors.includes(".dark")
    ) {
      declaration.remove();
      removedDarkToken = true;
    }
  });
  assert.ok(removedDarkToken, "Expected a .dark --destructive declaration");
  const unaffectedUtilities = assertUtilityParity(
    missingToken,
    react,
    selectors,
  );
  assert.throws(
    () => assertTokenParity(missingToken, react, unaffectedUtilities),
    /Renderer CSS token differs for --destructive\b/,
  );
  console.log("Rejected a renderer stylesheet missing .dark --destructive.");

  await page.setContent(
    badgeMarkup("badge", { tone: "neutral" }) +
      badgeMarkup("danger-tint", { tone: "danger-tint", variant: "destructive" }) +
      badgeMarkup("primary-fill", { tone: "primary", variant: "default" }) +
      badgeMarkup("destructive-fill", { tone: "danger", variant: "destructive" }),
  );
  await page.addStyleTag({ content: css });
  const checkFilledDots = async () => {
    for (const id of ["primary-fill", "destructive-fill"]) {
      const root = page.locator("#" + id);
      const color = await root.evaluate((element) => getComputedStyle(element).color);
      const fill = await root.locator("[data-badge-dot]").evaluate(
        (element) => getComputedStyle(element).backgroundColor,
      );
      assert.equal(fill, color, id);
    }
  };
  const badge = page.locator("#badge");
  const state = () =>
    page.evaluate(() => {
      const root = document.documentElement;
      const badge = getComputedStyle(document.getElementById("badge") ?? root);
      const dot = getComputedStyle(
        document.querySelector("#badge [data-badge-dot]") ?? root,
      );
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
  await checkFilledDots();

  await page.evaluate(() => document.documentElement.classList.add("dark"));
  const dark = await state();
  assert.equal(dark.background, "oklch(0 0 0)");
  assert.notEqual(dark.badgeBackground, dark.background);
  assert.notEqual(dark.dotColor, light.dotColor);
  await checkFilledDots();
  const dangerTint = page.locator("#danger-tint");
  assert.equal(
    await dangerTint.evaluate(
      (element) => getComputedStyle(element).backgroundColor,
    ),
    "oklch(0.7 0.18 25.721 / 0.1)",
  );
  assert.equal(
    await dangerTint
      .locator("[data-badge-dot]")
      .evaluate((element) => getComputedStyle(element).color),
    "oklch(0.7 0.18 25.721)",
  );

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
