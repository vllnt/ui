import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { basename, join } from "node:path";

import type { Browser, Page } from "playwright";

import { bundleBadgeResolver } from "../../build.ts";
import { assertMangleSafe } from "./build.ts";
import { models } from "./generate.ts";

/** The key list that shipped before the guard. It renamed `leading`, `rootClass` and `dotClass` in tailwind-merge and the recipe. */
const previousKeys = /^(applyRecipe|attrs|button|classes|defaultType|dotClass|leading|mirror|nestedPrefix|nestedWarning|ownedRoot|ownsRoot|release|restore|rootClass|slotProp|tag)$/;

/** Caller classes that tailwind-merge resolves against recipe classes, so a renamed library key changes the result. */
const callerClasses = [
  "", "leading-6", "text-lg", "leading-none text-xs", "text-xs leading-none", "leading-tight text-sm leading-loose",
  "p-4 px-2", "px-2 p-4", "font-bold font-normal", "rounded-sm rounded-lg", "bg-primary bg-destructive", "gap-1 gap-x-2",
  "size-4 w-8", "tracking-tight tracking-wide", "border border-2 border-0", "opacity-50 opacity-100",
  "text-foreground text-red-500", "whitespace-nowrap whitespace-normal", "h-4 min-h-8", "flex hidden", "uppercase lowercase",
];

type Spec = { tag: string; attributes: [string, string][] };

/** Every component with each single prop value, each with every caller class. */
function specs() {
  return models.flatMap(({ id, props }) => {
    const variations: [string, string][][] = [[]];
    for (const [name, prop] of Object.entries(props)) {
      const attribute = name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
      if (prop.type === "boolean") variations.push([[attribute, ""]]);
      else if (prop.type === "enum") for (const value of prop.values ?? []) variations.push([[attribute, String(value)]]);
    }
    return variations.flatMap((attributes): Spec[] => callerClasses.map((name) => ({
      tag: `vllnt-${id}`,
      attributes: name ? [...attributes, ["class", name]] : attributes,
    })));
  });
}

async function shippedPage(browser: Browser, url: string) {
  const page = await browser.newPage();
  await page.goto(url);
  await page.addScriptTag({ content: "globalThis.__name = (value) => value;" });
  await page.evaluate(() => {
    const registrations = Reflect.get(window, "wcRegistrations");
    registrations.defineBadge();
    registrations.defineHeading();
    registrations.defineButton();
  });
  return page;
}

async function referencePage(browser: Browser, dist: string) {
  const page = await browser.newPage();
  await page.route("http://wc-reference.test/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/") {
      await route.fulfill({
        contentType: "text/html",
        body: '<main></main><script type="module">import { defineBadge, defineHeading, defineButton } from "/index.js"; defineBadge(); defineHeading(); defineButton(); window.referenceReady = true;</script>',
      });
    } else {
      await route.fulfill({ contentType: "text/javascript", body: await readFile(join(dist, basename(path))) });
    }
  });
  await page.goto("http://wc-reference.test/");
  await page.waitForFunction(() => Reflect.get(window, "referenceReady") === true);
  await page.addScriptTag({ content: "globalThis.__name = (value) => value;" });
  return page;
}

function render(page: Page, list: Spec[]) {
  return page.evaluate((list) => {
    const main = document.querySelector("main")!;
    return list.map(({ tag, attributes }) => {
      const host = document.createElement(tag);
      for (const [name, value] of attributes) host.setAttribute(name, value);
      host.textContent = "Text";
      main.append(host);
      const html: string | null = Reflect.get(host, "root")?.outerHTML ?? null;
      host.remove();
      return html;
    });
  }, list);
}

/**
 * Property mangling must not change what a caller sees. The shipped bundle renders every component and caller class,
 * and an unmangled build of the same sources is the reference.
 */
export async function checkWCMangling(browser: Browser, url: string, reference: string) {
  const { code } = await bundleBadgeResolver();
  await assert.rejects(assertMangleSafe(code, previousKeys), /dotClass, leading, rootClass/,
    "[mangle-guard] The guard must reject the list that renamed library keys");

  const list = specs();
  const shipped = await shippedPage(browser, url);
  const twin = await referencePage(browser, reference);
  try {
    const [actual, expected] = await Promise.all([render(shipped, list), render(twin, list)]);
    const differing = list.flatMap(({ tag, attributes }, index) => actual[index] === expected[index] ? [] : [
      `${tag} ${JSON.stringify(attributes)}\n  shipped   ${actual[index]}\n  reference ${expected[index]}`,
    ]);
    assert.deepEqual(differing, [],
      `[mangle-parity] ${differing.length} of ${list.length} elements differ from the unmangled build\n${differing.slice(0, 4).join("\n")}`);
    const heading = await shipped.evaluate(() => {
      const host = document.createElement("vllnt-heading");
      host.className = "text-lg";
      document.querySelector("main")!.append(host);
      const root: HTMLElement | null = Reflect.get(host, "root");
      return root?.className ?? null;
    });
    assert.ok(heading !== null && !heading.includes("leading-"),
      `[mangle-heading] class="text-lg" must replace the recipe line height, got ${heading}`);
    console.log(`WC mangling matches the unmangled build for ${list.length} caller-class elements; the guard rejects the previous key list (dotClass, leading, rootClass)`);
  } finally {
    await shipped.close();
    await twin.close();
  }
}
