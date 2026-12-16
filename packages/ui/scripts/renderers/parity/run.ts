import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";

import axe from "axe-core";
import type { Browser, BrowserContext, Page } from "playwright";

import type { Consumer, Fixture } from "./contract.ts";
import type { Environment, EnvironmentResult } from "./evidence.ts";
import type {} from "./fixture.ts";
import { reviewShot } from "./review.ts";

export const environments = [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
].flatMap((viewport) =>
  (["light", "dark"] as const).flatMap((theme) =>
    (["off", "on"] as const).map((glass) => ({ viewport, theme, glass, deviceScaleFactor: 1 })),
  ),
);

const shotOptions = { fullPage: true, animations: "disabled", caret: "hide" } as const;
const updateId = "edge/attributes-and-update";

export function captureShot(page: Page) {
  return page.screenshot(shotOptions);
}

export async function openFixture(
  consumer: Consumer,
  environment: Environment,
  cases: Fixture[],
  context: BrowserContext,
) {
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => { errors.push(error.message); });
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.clock.setFixedTime(new Date("2026-01-01T12:00:00Z"));
  await page.goto(consumer.url);
  await page.evaluate(async ({ theme, glass, cases }) => {
    window.rendererFixture.setTheme(theme, glass);
    await window.rendererFixture.mount(cases);
    const blur = getComputedStyle(document.documentElement).getPropertyValue("--blur-glass-default").trim();
    if (blur !== (glass === "on" ? "20px" : "0px")) {
      throw new Error(`[glass] Unexpected blur token ${blur} for glass ${glass}`);
    }
  }, { ...environment, cases });
  return {
    page,
    checkErrors: () => assert.deepEqual(errors, [], `[${consumer.target}] browser errors`),
  };
}

export async function createContext(browser: Browser, environment: Environment) {
  const context = await browser.newContext({
    viewport: environment.viewport,
    deviceScaleFactor: environment.deviceScaleFactor,
    colorScheme: environment.theme,
    reducedMotion: "reduce",
    timezoneId: "UTC",
    locale: "en-US",
  });
  context.setDefaultTimeout(10_000);
  return context;
}

export async function inspect(page: Page, shot?: Buffer) {
  const roots = await page.evaluate(() => window.rendererFixture.inspect());
  const dots = roots.flatMap(({ id, dot }) =>
    dot ? [{ id, box: dot.box }] : [],
  );
  if (dots.length) {
    const png = (shot ?? await captureShot(page)).toString("base64");
    const ratios = await page.evaluate(({ png, dots }) =>
      window.rendererFixture.sampleDotContrast(png, dots), { png, dots });
    const failures = ratios.filter(({ ratio }) => ratio < 3)
      .map(({ id, ratio }) => `${id} ${ratio.toFixed(2)}:1`);
    assert.equal(failures.length, 0, `[dot-contrast] Below 3:1: ${failures.join(", ")}`);
  }
  const aria = await page.locator("main").ariaSnapshot();
  assert.deepEqual(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true,
    "[overflow] Badge fixtures must fit the viewport",
  );
  return { roots, aria };
}

export async function checkAxe(page: Page) {
  await page.addScriptTag({ content: axe.source });
  const result = await page.evaluate(async () => {
    const browserAxe: typeof axe = Reflect.get(window, "axe");
    const { violations } = await browserAxe.run({
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"] },
    });
    return violations.map(({ id, nodes }: axe.Result) => ({
      id,
      nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
    }));
  });
  assert.deepEqual(result, [], "[axe] WCAG 2.2 A/AA violations");
}

export async function checkTabOrder(page: Page) {
  const before = page.locator("[data-before]");
  const after = page.locator("[data-after]");
  await before.focus();
  await page.keyboard.press("Tab");
  assert.ok(await after.evaluate((element) => element === document.activeElement),
    "[tab-order] Tab did not skip Badge and its dot.");
  await page.keyboard.press("Shift+Tab");
  assert.ok(await before.evaluate((element) => element === document.activeElement),
    "[tab-order] Shift+Tab did not skip Badge and its dot.");
  for (const control of [before, after]) {
    if (control === after) await page.keyboard.press("Tab");
    assert.ok(await control.evaluate((element) => {
      const style = getComputedStyle(element);
      return element.matches(":focus-visible") && style.outlineStyle === "solid" &&
        Number.parseFloat(style.outlineWidth) >= 2;
    }), "[focus] Expected a visible outline on the surrounding control.");
  }
}

async function assertClick(page: Page) {
  const clicks = await page.evaluate(() => window.rendererFixture.activity.clicks);
  assert.equal(clicks.length, 1, "[click] The Badge click must bubble exactly once.");
  const [click] = clicks;
  assert.ok(click?.trusted && click.targetsRoot,
    "[click-origin] The delegate must receive the original click on the semantic root.");
  assert.equal(click.defaultPrevented, false, "[click-default] The Badge click must keep its default action.");
}

export async function checkDelegatedClick(page: Page) {
  const fixture = page.getByRole("region", { name: updateId, exact: true });
  await fixture.getByText("Queued", { exact: true }).click();
  await assertClick(page);
  return fixture;
}

async function exerciseUpdate(page: Page, { theme, glass }: Environment) {
  await checkTabOrder(page);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  const activity = () => page.evaluate(() => window.rendererFixture.activity);
  const keys = await activity();
  assert.equal(keys.clicks.length, 0, "[keys] Badge synthesized a click.");
  assert.deepEqual(
    keys.keys.filter(({ key }) => key !== "Shift"),
    ["Tab", "Tab", "Tab", "ArrowRight", "Enter", " "].map((key) => ({ key, prevented: false })),
    "[keys] A key did not bubble or its default was prevented.",
  );

  const fixture = await checkDelegatedClick(page);
  await page.locator("[data-after]").focus();
  const updated = await page.evaluate(async ({ updateId, theme, glass }) => {
    const focused = document.activeElement;
    const initial = await window.rendererFixture.update(updateId);
    if (document.activeElement !== focused || document.getElementById("release-before")) {
      throw new Error("[update] Focus or the old ARIA reference survived incorrectly.");
    }
    const beforeThemeChange = getComputedStyle(document.documentElement).getPropertyValue("--background");
    window.rendererFixture.setTheme(theme === "light" ? "dark" : "light", glass);
    await window.rendererFixture.settle();
    const switched = window.rendererFixture.inspect().find(({ id }) => id === updateId);
    const afterThemeChange = getComputedStyle(document.documentElement).getPropertyValue("--background");
    if (!switched || afterThemeChange === beforeThemeChange ||
        document.activeElement !== focused) {
      throw new Error("[theme-change] Theme did not update in place with focus preserved.");
    }
    window.rendererFixture.setTheme(theme, glass);
    await window.rendererFixture.settle();
    return { initial, switched };
  }, { updateId, theme, glass });
  const aria = await fixture.ariaSnapshot();
  await checkAxe(page);
  // Give delayed host handlers time to run with the updated Badge still mounted.
  await page.evaluate(() => new Promise<void>((done) => setTimeout(done, 150)));
  await assertClick(page);
  return { ...updated, aria };
}

async function diagnostics(page: Page, directory: string, label: string) {
  const session = await page.context().newCDPSession(page);
  try {
    const tree = await session.send("Accessibility.getFullAXTree");
    await Promise.all([
      writeFile(join(directory, `${label}.html`), await page.content()),
      writeFile(join(directory, `${label}.aria.yml`), await page.locator("main").ariaSnapshot()),
      writeFile(join(directory, `${label}.ax.json`), JSON.stringify(tree, null, 2)),
    ]);
  } finally {
    await session.detach();
  }
}

async function pixelDiff(page: Page, first: Buffer, second: Buffer) {
  if (first.equals(second)) return { count: 0, png: "", firstDifference: undefined };
  return page.evaluate(
    ([a, b]) => window.rendererFixture.comparePixels(a, b),
    [first.toString("base64"), second.toString("base64")] as const,
  );
}

export async function compareShots(
  reference: Page, referenceShot: Buffer, candidateShot: Buffer, directory: string, name: string,
) {
  const diff = await pixelDiff(reference, referenceShot, candidateShot);
  if (diff.count === 0) return;
  const recapture = await captureShot(reference);
  const stability = await pixelDiff(reference, referenceShot, recapture);
  await Promise.all([
    writeFile(join(directory, `${name}-reference.png`), referenceShot),
    writeFile(join(directory, `${name}-reference-recapture.png`), recapture),
    writeFile(join(directory, `${name}-candidate.png`), candidateShot),
    writeFile(join(directory, `${name}-diff.png`), Buffer.from(diff.png, "base64")),
  ]);
  assert.equal(stability.count, 0, "[unstable-reference] React changed on recapture.");
  const caseId = await reference.evaluate((point) => {
    if (!point) return undefined;
    return [...document.querySelectorAll("[data-case]")].find((element) => {
      const { top, bottom, left, right } = element.getBoundingClientRect();
      return point.y >= top + scrollY && point.y < bottom + scrollY &&
        point.x >= left + scrollX && point.x < right + scrollX;
    })?.getAttribute("data-case");
  }, diff.firstDifference);
  assert.equal(diff.count, 0, `[pixels] ${caseId ?? name} differs at ${JSON.stringify(diff.firstDifference)}.`);
}

export async function runParity(
  browser: Browser, reference: Consumer, candidate: Consumer, cases: Fixture[], directory: string, review?: string,
) {
  assert.equal(candidate.sha, reference.sha, "Comparison requires consumers from the same commit.");
  const results: EnvironmentResult[] = [];
  for (const environment of environments) {
    const { viewport, theme, glass } = environment;
    const label = [viewport.width, viewport.height, theme, glass].join("-");
    const contexts = [
      await createContext(browser, environment),
      await createContext(browser, environment),
    ] as const;
    let failed = true;
    try {
      for (const context of contexts) await context.tracing.start({ screenshots: true, snapshots: true });
      const first = await openFixture(reference, environment, cases, contexts[0]);
      const second = await openFixture(candidate, environment, cases, contexts[1]);
      const pages = [first.page, second.page];
      const referenceShot = await captureShot(first.page);
      const candidateShot = await captureShot(second.page);
      const [expected, actual] = await Promise.all([
        inspect(first.page, referenceShot), inspect(second.page, candidateShot),
      ]);
      for (const page of pages) await checkAxe(page);
      await compareShots(first.page, referenceShot, candidateShot, directory, label);
      if (review && viewport.width === 390 && glass === "off") {
        const selector = '[data-row]:has([data-case="story/Tones/1"])';
        await reviewShot(first.page, selector, join(review, `badge-${label}-react.jpg`));
        await reviewShot(second.page, selector, join(review, `badge-${label}-wc.jpg`));
      }
      assert.equal(actual.aria, expected.aria, `[${label}] labelled fixture ARIA diverged`);
      assert.deepEqual(actual.roots.map(({ id }) => id), cases.map(({ id }) => id));
      for (const [index, root] of actual.roots.entries()) {
        assert.deepEqual(root, expected.roots[index], `[${label}] DOM or computed styles diverged for ${root.id}`);
      }
      const referenceUpdate = await exerciseUpdate(first.page, environment);
      const candidateUpdate = await exerciseUpdate(second.page, environment);
      assert.deepEqual(candidateUpdate, referenceUpdate, `[${label}] Badge update diverged`);
      await compareShots(first.page, await captureShot(first.page),
        await captureShot(second.page), directory, `${label}-updated`);
      for (const page of pages) {
        await assertClick(page);
        await page.evaluate(() => window.rendererFixture.unmount());
        await assertClick(page);
      }
      first.checkErrors();
      second.checkErrors();
      results.push({
        ...environment,
        status: "passed",
        caseCount: actual.roots.length,
        caseIds: actual.roots.map(({ id }) => id),
        differingPixels: 0,
      });
      console.log(`${label} · ${cases.length} cases · 0 differing pixels · markup, axe and updates passed`);
      failed = false;
    } finally {
      if (failed) {
        const failedPages = contexts.flatMap((context) => context.pages());
        const diagnosticsResults = await Promise.allSettled(failedPages.map((page, index) =>
          diagnostics(page, directory, `${label}-${index}`),
        ));
        for (const result of diagnosticsResults) if (result.status === "rejected") console.error(result.reason);
      }
      for (const [index, context] of contexts.entries()) {
        try {
          await context.tracing.stop(failed ? { path: join(directory, `${label}-${index}.zip`) } : undefined);
        } finally {
          await context.close();
        }
      }
    }
  }
  return results;
}
