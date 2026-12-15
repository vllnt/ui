import assert from "node:assert/strict";
import { join } from "node:path";

import type { Browser, Page } from "playwright";

import type { AdditionalInput, Consumer } from "./contract.ts";
import type { Environment } from "./evidence.ts";
import { reviewShot } from "./review.ts";
import { captureShot, checkAxe, compareShots, createContext, environments } from "./run.ts";

const levels = [1, 2, 3, 4, 5, 6] as const;
const variants = ["default", "destructive", "ghost", "link", "outline", "secondary", "unstyled"] as const;
const sizes = ["default", "icon", "icon-lg", "lg", "sm"] as const;
const cases: { id: string; input: AdditionalInput; review?: boolean }[] = [
  { id: "heading/default", input: { component: "heading", children: "Overview" } },
  ...levels.flatMap((level) => [undefined, ...levels].map((headingSize) => ({
    id: `heading/${level}/${headingSize ?? "auto"}`,
    input: { component: "heading" as const, level, headingSize, children: `Heading level ${level}` },
    review: headingSize === undefined,
  }))),
  ...variants.flatMap((variant) => sizes.map((size) => ({
    id: `button/${variant}/${size}`,
    input: { component: "button" as const, variant, size, children: size.startsWith("icon") ? "X" : variant,
      ...(size.startsWith("icon") && { attrs: { "aria-label": `${variant} ${size}` } }),
      // Unstyled Button consumers provide their own accessible hit area.
      ...(variant === "unstyled" && { className: "h-9 border-foreground" }),
    },
    review: size === "default",
  }))),
  { id: "button/link-slot", input: { component: "button", variant: "link", link: true, children: "More details" } },
  { id: "button/disabled", input: { component: "button", disabled: true, children: "Unavailable" } },
];

async function open(page: Page, url: string, environment: Environment) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.clock.setFixedTime(new Date("2026-01-01T12:00:00Z"));
  await page.goto(url);
  const result = await page.evaluate(async ({ cases, theme, glass }) => {
    const { rendererAdditional: adapter, rendererFixture: fixture } = window;
    fixture.setTheme(theme, glass);
    const main = document.querySelector("main")!;
    const samples = new Map<string, HTMLElement>();
    const roots: HTMLElement[] = [];
    // Keep representative rows together for the reviewer and keep the case order fixed.
    for (const { id, input, review } of cases) {
      let parent = main as HTMLElement;
      if (review) {
        const group = samples.get(input.component) ?? document.createElement("div");
        group.dataset.review = input.component;
        if (!group.isConnected) main.append(group);
        samples.set(input.component, group);
        parent = group;
      }
      const region = document.createElement("section");
      region.setAttribute("aria-label", id);
      region.dataset.case = id;
      parent.append(region);
      roots.push(await adapter.mount(region, input));
    }
    const probe = document.createElement("button");
    const mount = main.querySelector('[data-case="button/default/default"]')!;
    mount.append(probe);
    const border = getComputedStyle(probe).borderTopWidth;
    probe.remove();
    if (border !== "0px") throw new Error(`[fixture-border] Expected no border on a bare mounted button, got ${border}`);
    await fixture.settle();
    return roots.map((root, index) => {
      const { id, input } = cases[index]!;
      const tag = input.component === "heading" ? `h${input.level ?? 2}` : input.link ? "a" : "button";
      if (root.localName !== tag || root.textContent !== input.children) throw new Error(`${id}: expected ${tag} and label`);
      if (root.parentElement?.localName !== "section") {
        const host = root.parentElement!;
        if (host.children.length !== 1 || getComputedStyle(host).display !== "contents" ||
          host.getBoundingClientRect().width || host.tabIndex !== -1 || host.hasAttribute("role") ||
          host.getAttributeNames().some((name) => name.startsWith("aria-"))) throw new Error(`${id}: interactive host`);
      }
      if (input.component === "heading") {
        const size = input.headingSize ?? input.level ?? 2;
        const token = `--font-size-h${size}`;
        const probe = document.createElement("span");
        probe.style.fontSize = `var(${token})`;
        root.append(probe);
        const style = getComputedStyle(root);
        const correctScale = style.getPropertyValue(token).trim() &&
          style.fontSize === getComputedStyle(probe).fontSize;
        probe.remove();
        if (!correctScale) throw new Error(`${id}: wrong scale`);
      }
      if (input.component === "button" && ["ghost", "link", "outline"].includes(input.variant ?? "")) {
        const expectedBorder = input.variant === "outline" ? "1px" : "0px";
        if (getComputedStyle(root).borderTopWidth !== expectedBorder) {
          throw new Error(`[button-border] ${id} must have a ${expectedBorder} border`);
        }
      }
      return { id, tag, attrs: Object.fromEntries([...root.attributes].map(({ name, value }) => [name, value])), layout: fixture.measure(root) };
    });
  }, { ...environment, cases });
  return { result, errors };
}

async function compareButtonStates(
  pages: readonly [Page, Page], label: string, evidence: string, review?: string,
) {
  const selector = '[data-review="button"]';
  const ghost = '[data-case="button/ghost/default"] button';
  const [first, second] = pages;
  for (const state of ["rest", "hover", "focus-visible"] as const) {
    for (const [page, target] of [[first, "react"], [second, "wc"]] as const) {
      if (state === "hover") {
        await page.locator(ghost).hover();
        assert.ok(await page.locator(ghost).evaluate((element) => element.matches(":hover")));
      } else if (state === "focus-visible") {
        await page.mouse.move(0, 0);
        await page.locator('[data-case="button/destructive/default"] button').focus();
        await page.keyboard.press("Tab");
        assert.ok(await page.locator(ghost).evaluate((element) => element.matches(":focus-visible")));
      }
      if (review) await reviewShot(page, selector, join(review, `button-${label}-${state}-${target}.jpg`));
    }
    if (state !== "rest") {
      await compareShots(first, await captureShot(first), await captureShot(second), evidence, `${label}-button-${state}`);
    }
  }
}

async function keyboardAndUpdate(page: Page) {
  const button = page.locator('[data-case="button/default/default"] button');
  const link = page.getByRole("link", { name: "More details" });
  const disabled = page.getByRole("button", { name: "Unavailable" });
  assert.equal(await disabled.isDisabled(), true);
  await page.evaluate(() => {
    document.querySelector("main")!.addEventListener("click", (event) => {
      const region = (event.target as HTMLElement).closest<HTMLElement>("[data-case]")!;
      region.dataset.clicks = String(Number(region.dataset.clicks ?? 0) + 1);
      if ((event.target as HTMLElement).closest("a")) event.preventDefault();
    });
  });
  const count = () => button.locator("xpath=ancestor::section").getAttribute("data-clicks");
  await button.click();
  assert.equal(await count(), "1", "One pointer activation");
  await button.focus();
  await page.keyboard.press("Enter");
  assert.equal(await count(), "2", "One Enter activation");
  await page.keyboard.press("Space");
  assert.equal(await count(), "3", "One Space activation");
  await link.focus();
  await page.keyboard.press("Enter");
  assert.equal(await link.locator("xpath=ancestor::section").getAttribute("data-clicks"), "1");
  await page.keyboard.press("Tab");
  assert.equal(await disabled.evaluate((element) => element === document.activeElement), false);
  const update = await page.evaluate(async () => {
    const heading = document.querySelector<HTMLElement>('[data-case="heading/default"]')!;
    const active = document.activeElement;
    const root = await window.rendererAdditional.update(heading, { component: "heading", level: 4, headingSize: 3, children: "Updated overview" });
    if (document.activeElement !== active) throw new Error("Heading update moved focus");
    await window.rendererFixture.settle();
    return { tag: root.localName, text: root.textContent, layout: window.rendererFixture.measure(root) };
  });
  assert.equal(update.tag, "h4");
  assert.equal(update.text, "Updated overview");
  assert.equal(await page.getByRole("heading", { level: 4, name: "Updated overview" }).count(), 1);
  return update;
}

export async function compareAdditional(browser: Browser, react: Consumer, wc: Consumer, evidence: string, review?: string) {
  assert.equal(react.sha, wc.sha);
  assert.equal(new Set(cases.map(({ id }) => id)).size, cases.length);
  const reports = [];
  for (const environment of environments) {
    const label = `${environment.viewport.width}-${environment.theme}-${environment.glass}`;
    const contexts = [await createContext(browser, environment), await createContext(browser, environment)] as const;
    try {
      const [first, second] = await Promise.all(contexts.map((context) => context.newPage()));
      const reference = await open(first, react.url, environment);
      const candidate = await open(second, wc.url, environment);
      assert.deepEqual(candidate.result, reference.result, `[${label}] semantic roots, attributes or CSS diverged`);
      assert.equal(await second.locator("main").ariaSnapshot(), await first.locator("main").ariaSnapshot());
      for (const page of [first, second]) {
        await checkAxe(page);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      }
      await compareShots(first, await captureShot(first), await captureShot(second), evidence, `${label}-heading-button`);
      if (environment.glass === "off") {
        await compareButtonStates([first, second], label, evidence, review);
        if (review && environment.viewport.width === 390) {
          await reviewShot(first, '[data-review="heading"]', join(review, `heading-${label}-react.jpg`));
          await reviewShot(second, '[data-review="heading"]', join(review, `heading-${label}-wc.jpg`));
        }
      }
      assert.deepEqual(await keyboardAndUpdate(second), await keyboardAndUpdate(first));
      await compareShots(first, await captureShot(first), await captureShot(second), evidence, `${label}-heading-button-updated`);
      for (const page of [first, second]) {
        await page.evaluate(async () => {
          for (const section of document.querySelectorAll<HTMLElement>("section[data-case]")) {
            await window.rendererAdditional.unmount(section);
            if (section.childNodes.length) throw new Error("Additional fixture survived teardown");
          }
        });
      }
      assert.deepEqual([...reference.errors, ...candidate.errors], []);
      reports.push({ ...environment, differingPixels: 0, caseIds: cases.map(({ id }) => id) });
      console.log(`${label} · ${cases.length} Heading and Button cases · 0 differing pixels`);
    } finally {
      await Promise.all(contexts.map((context) => context.close()));
    }
  }
  return reports;
}
