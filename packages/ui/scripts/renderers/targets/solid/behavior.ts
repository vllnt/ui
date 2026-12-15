import assert from "node:assert/strict";

import type { Browser } from "playwright";

import type { Spec } from "../fixtures.ts";

/** The levels a Heading accepts: the numbers, and the strings a template writes. */
export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6 | "1" | "2" | "3" | "4" | "5" | "6";

/** What a scenario tells the test: a name, and for a submit the entries of its form. */
export type Recorder = (name: string, detail?: string[]) => void;

/** What a mounted `Host` fixture lets a test do. */
export interface HostHandle {
  set(next: Spec): void;
  unmount(): void;
}

/** What a mounted `Behavior` fixture lets a test do. */
export interface BehaviorHandle {
  root(): HTMLElement | null;
  update(next: { dot?: boolean; level?: HeadingLevel }): void;
  unmount(): void;
}

/** What the packed parity adapter hands the browser checks, next to the adapters the parity run drives. */
export interface SolidRegistrations {
  mount(target: HTMLElement, scenario: string, record: Recorder): BehaviorHandle;
}

declare global {
  interface Window {
    solidRegistrations: SolidRegistrations;
  }
}

/**
 * Check in Chromium what the parity cases cannot see: native form participation, the as-child merge with real
 * events, reactive updates that keep the root element, the `ref` on the root, and a clean teardown.
 *
 * tsx compiles this file with `keepNames`, so the function it sends to the page calls `__name` for each named
 * function inside it. The page has no such helper, and the script tag below defines it.
 */
export async function checkSolidBehavior(browser: Browser, url: string) {
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  try {
    await page.goto(url);
    await page.addScriptTag({ content: "globalThis.__name = (value) => value;" });
    const result = await page.evaluate(() => {
      const { mount } = window.solidRegistrations;
      const main = document.querySelector("main")!;
      const calls: string[] = [];
      const submissions: string[][] = [];
      function behave(scenario: string) {
        const container = document.createElement("div");
        main.append(container);
        const handle = mount(container, scenario, (name, detail) => {
          if (name === "submit" && detail) submissions.push(detail);
          else calls.push(name);
        });
        return { container, handle };
      }

      const form = behave("form");
      const [save, reset, plain] = [...form.container.querySelectorAll("button")];
      const input = form.container.querySelector("input")!;
      input.defaultValue = "initial";
      save!.click();
      input.value = "edited";
      reset!.click();
      const afterReset = input.value;
      plain!.click();

      const slot = behave("slot");
      const link = slot.container.querySelector("a")!;
      link.click();

      const disabled = behave("disabled-link");
      const bare = behave("no-child");

      const updated = behave("badge");
      const badgeRoot = updated.container.firstElementChild;
      const before = badgeRoot!.querySelectorAll("[data-badge-dot]").length;
      updated.handle.update({ dot: true });
      const withDot = updated.container.firstElementChild === badgeRoot && badgeRoot!.querySelectorAll("[data-badge-dot]").length;
      updated.handle.update({ dot: false });
      const withoutDot = updated.container.firstElementChild === badgeRoot && badgeRoot!.querySelectorAll("[data-badge-dot]").length;

      const heading = behave("heading");
      const tags = [heading.container.firstElementChild!.localName];
      for (const level of [4, "3"] as const) {
        heading.handle.update({ level });
        tags.push(heading.container.firstElementChild!.localName);
      }

      const observed = {
        submissions,
        afterReset,
        slot: {
          tag: link.localName,
          buttons: slot.container.querySelectorAll("button").length,
          label: link.getAttribute("aria-label"),
          title: link.getAttribute("title"),
          href: link.getAttribute("href"),
          classes: link.className.split(" ").filter((name) => name.endsWith("-class")),
          calls,
        },
        disabledLink: disabled.container.querySelector("a")?.getAttribute("disabled"),
        bare: bare.container.childNodes.length,
        dot: { before, withDot, withoutDot, boundRoot: updated.handle.root() === badgeRoot },
        tags,
      };
      const mounted = [form, slot, disabled, bare, updated, heading];
      for (const { handle } of mounted) handle.unmount();
      return { ...observed, left: mounted.map(({ container }) => container.childNodes.length) };
    });
    assert.deepEqual(result.submissions, [["field=initial", "intent=save"]], "Only the submit button submits, with its name and value");
    assert.equal(result.afterReset, "initial", "A reset button resets its form");
    assert.deepEqual(result.slot, {
      tag: "a", buttons: 0, label: "Child label", title: "Host title", href: "#saved",
      classes: ["host-class", "child-class"], calls: ["child", "host"],
    });
    assert.equal(result.disabledLink, "");
    assert.equal(result.bare, 0, "An as-child button with no element child renders nothing");
    assert.deepEqual(result.dot, { before: 0, withDot: 1, withoutDot: 0, boundRoot: true });
    assert.deepEqual(result.tags, ["h2", "h4", "h3"]);
    assert.deepEqual(result.left, [0, 0, 0, 0, 0, 0], "Unmounting leaves nothing behind");
    assert.deepEqual(errors, []);
    console.log("Solid behavior: form, as-child, reactive update, ref and teardown checks passed.");
  } finally {
    await page.close();
  }
}
