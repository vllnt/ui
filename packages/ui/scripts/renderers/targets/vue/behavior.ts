import assert from "node:assert/strict";

import type { Browser } from "playwright";

/** What the packed parity adapter hands the browser checks, next to the adapters the parity run drives. */
export interface VueRegistrations {
  Badge: unknown;
  Button: unknown;
  Heading: unknown;
  createApp(root: { render(): unknown }): { mount(container: Element): unknown; unmount(): void };
  h(type: unknown, props?: Record<string, unknown> | null, children?: unknown): unknown;
  nextTick(): Promise<void>;
  ref<T>(value: T): { value: T };
}

declare global {
  interface Window {
    vueRegistrations: VueRegistrations;
  }
}

/**
 * Check in Chromium what the parity cases cannot see: native form participation, the as-child merge with real
 * events, reactive updates that keep the root element, the exposed root, and a clean teardown.
 *
 * tsx compiles this file with `keepNames`, so the function it sends to the page calls `__name` for each named
 * function inside it. The page has no such helper, and the script tag below defines it.
 */
export async function checkVueBehavior(browser: Browser, url: string) {
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  try {
    await page.goto(url);
    await page.addScriptTag({ content: "globalThis.__name = (value) => value;" });
    const result = await page.evaluate(async () => {
      const { Badge, Button, Heading, createApp, h, nextTick, ref } = window.vueRegistrations;
      const main = document.querySelector("main")!;
      async function mount(render: () => unknown) {
        const container = document.createElement("div");
        main.append(container);
        const app = createApp({ render });
        app.mount(container);
        await nextTick();
        return { app, container };
      }

      const submissions: string[][] = [];
      const form = await mount(() => h("form", {
        onSubmit: (event: SubmitEvent) => {
          event.preventDefault();
          if (!(event.currentTarget instanceof HTMLFormElement)) throw new Error("Expected the submit to reach the form");
          submissions.push(Array.from(new FormData(event.currentTarget, event.submitter), ([name, value]) => `${name}=${value}`));
        },
      }, [
        h("input", { name: "field" }),
        h(Button, { type: "submit", name: "intent", value: "save" }, () => "Save"),
        h(Button, { type: "reset" }, () => "Reset"),
        h(Button, null, () => "Plain"),
      ]));
      const [save, reset, plain] = [...form.container.querySelectorAll("button")];
      const input = form.container.querySelector("input")!;
      input.defaultValue = "initial";
      save!.click();
      input.value = "edited";
      reset!.click();
      const afterReset = input.value;
      plain!.click();

      const calls: string[] = [];
      const slot = await mount(() => h(Button, {
        asChild: true,
        class: "host-class",
        title: "Host title",
        "aria-label": "Host label",
        onClick: () => calls.push("host"),
      }, () => h("a", {
        href: "#saved",
        class: "child-class",
        "aria-label": "Child label",
        onClick: (event: Event) => { calls.push("child"); event.preventDefault(); },
      }, "Details")));
      const link = slot.container.querySelector("a")!;
      link.click();

      const disabled = await mount(() => h(Button, { asChild: true, disabled: true }, () => h("a", { href: "#x" }, "Link")));

      const dot = ref(false);
      const badge = ref<{ root: HTMLElement } | null>(null);
      const updated = await mount(() => h(Badge, { dot: dot.value, ref: badge, tone: "success" }, () => "Active"));
      const badgeRoot = updated.container.firstElementChild;
      const before = badgeRoot!.querySelectorAll("[data-badge-dot]").length;
      dot.value = true;
      await nextTick();
      const withDot = updated.container.firstElementChild === badgeRoot && badgeRoot!.querySelectorAll("[data-badge-dot]").length;
      dot.value = false;
      await nextTick();
      const withoutDot = updated.container.firstElementChild === badgeRoot && badgeRoot!.querySelectorAll("[data-badge-dot]").length;

      const level = ref<number | string>(2);
      const heading = await mount(() => h(Heading, { level: level.value }, () => "Title"));
      const tags = [heading.container.firstElementChild!.localName];
      for (const next of [4, "3"]) {
        level.value = next;
        await nextTick();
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
        dot: { before, withDot, withoutDot, exposedRoot: badge.value?.root === badgeRoot },
        tags,
      };
      const mounted = [form, slot, disabled, updated, heading];
      for (const { app } of mounted) app.unmount();
      return { ...observed, left: mounted.map(({ container }) => container.childNodes.length) };
    });
    assert.deepEqual(result.submissions, [["field=initial", "intent=save"]], "Only the submit button submits, with its name and value");
    assert.equal(result.afterReset, "initial", "A reset button resets its form");
    assert.deepEqual(result.slot, {
      tag: "a", buttons: 0, label: "Child label", title: "Host title", href: "#saved",
      classes: ["host-class", "child-class"], calls: ["child", "host"],
    });
    assert.equal(result.disabledLink, "");
    assert.deepEqual(result.dot, { before: 0, withDot: 1, withoutDot: 0, exposedRoot: true });
    assert.deepEqual(result.tags, ["h2", "h4", "h3"]);
    assert.deepEqual(result.left, [0, 0, 0, 0, 0], "Unmounting leaves nothing behind");
    assert.deepEqual(errors, []);
    console.log("Vue behavior: form, as-child, reactive update, exposed root and teardown checks passed.");
  } finally {
    await page.close();
  }
}
