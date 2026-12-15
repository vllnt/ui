import assert from "node:assert/strict";

import type { Page } from "playwright";

/** The host keeps every attribute except Button's mirrored allowlist, and nested hosts never loop. */
export async function checkWCHostAttributes(page: Page) {
  // Playwright serializes the function without the name-preservation helper added by tsx.
  await page.addScriptTag({ content: "globalThis.__name = (value) => value;" });
  const { failures, counts } = await page.evaluate(async () => {
    const failures: string[] = [];
    const counts: Record<string, number[]> = {};
    const modes = ["same-task", "microtask"] as const;
    const tags = ["vllnt-badge", "vllnt-heading", "vllnt-button"] as const;
    const expect = (label: string, condition: unknown, detail?: unknown) => {
      if (!condition) failures.push(detail === undefined ? label : `${label} ${JSON.stringify(detail)}`);
    };
    const rootOf = (host: Element): HTMLElement | null => Reflect.get(host, "root");
    const settle = async (mode: string) => {
      if (mode === "microtask") await Promise.resolve();
    };
    const tick = () => new Promise<void>((resolve) => { setTimeout(resolve, 20); });
    const create = (tag: string) => {
      const host = document.createElement(tag);
      host.textContent = "Text";
      return host;
    };
    const scratch = document.createElement("div");
    document.body.append(scratch);

    for (const mode of modes) {
      for (const tag of tags) {
        const parent = document.createElement("div");
        parent.attachShadow({ mode: "open" }).innerHTML = '<slot></slot><slot name="status"></slot>';
        scratch.append(parent);
        const connected = create(tag);
        connected.setAttribute("slot", "status");
        const later = create(tag);
        parent.append(connected, later);
        await Promise.resolve();
        later.slot = "status";
        await settle(mode);
        for (const [when, host] of [["connect", connected], ["later", later]] as const) {
          expect(`[slot-assignment] ${mode} ${tag} ${when}`,
            host.assignedSlot?.name === "status" && host.getAttribute("slot") === "status" && !rootOf(host)?.hasAttribute("slot"),
            { assigned: host.assignedSlot?.name ?? null, host: host.getAttribute("slot"), inner: rootOf(host)?.getAttribute("slot") ?? null });
        }
        parent.remove();
      }
    }

    for (const mode of modes) {
      for (const tag of tags) {
        const host = create(tag);
        scratch.append(host);
        await Promise.resolve();
        const cases = [
          ["hidden", "hidden", () => { host.hidden = true; }, () => { host.hidden = false; }, () => host.hidden],
          ["toggle", "data-on", () => { host.toggleAttribute("data-on", true); }, () => { host.toggleAttribute("data-on", false); }, () => host.hasAttribute("data-on")],
          ["dataset", "data-k", () => { host.dataset.k = "v"; }, () => { delete host.dataset.k; }, () => host.dataset.k !== undefined],
        ] as const;
        for (const [label, attribute, add, remove, read] of cases) {
          add();
          await settle(mode);
          expect(`[${label}-add] ${mode} ${tag}`, read() && host.hasAttribute(attribute) && !rootOf(host)?.hasAttribute(attribute),
            { read: read(), host: host.hasAttribute(attribute), inner: rootOf(host)?.hasAttribute(attribute) });
          await Promise.resolve();
          remove();
          await settle(mode);
          expect(`[${label}-remove] ${mode} ${tag}`, !read() && !host.hasAttribute(attribute) && !rootOf(host)?.hasAttribute(attribute),
            { read: read(), host: host.hasAttribute(attribute), inner: rootOf(host)?.hasAttribute(attribute) });
          await Promise.resolve();
        }
        host.remove();
      }
    }

    for (const mode of modes) {
      for (const tag of tags) {
        const host = create(tag);
        host.id = `${tag}-host`;
        host.setAttribute("data-state", "open");
        scratch.append(host);
        await settle(mode);
        expect(`[get-element-by-id] ${mode} ${tag}`, document.getElementById(host.id) === host && !rootOf(host)?.id);
        expect(`[attribute-selector] ${mode} ${tag}`,
          document.querySelector(`${tag}[data-state]`) === host && !rootOf(host)?.hasAttribute("data-state"));
        host.remove();
      }
    }

    const removers: Record<string, (host: HTMLElement, name: string) => void> = {
      removeAttribute: (host, name) => { host.removeAttribute(name); },
      toggleAttribute: (host, name) => { host.toggleAttribute(name, false); },
      removeNamedItem: (host, name) => {
        if (host.hasAttribute(name)) host.attributes.removeNamedItem(name);
      },
      reflection: (host, name) => {
        if (name === "aria-label") host.ariaLabel = null;
        else host.removeAttribute(name);
      },
    };
    for (const [api, remove] of Object.entries(removers)) {
      for (const [name, value, timing] of [["aria-label", "Label", "microtask"], ["aria-describedby", "note", "microtask"],
        ["name", "intent", "same-task"]] as const) {
        const host = create("vllnt-button");
        host.setAttribute("title", "Host title");
        host.setAttribute("data-k", "v");
        host.setAttribute("tabindex", "0");
        scratch.append(host);
        const inner = rootOf(host);
        host.setAttribute(name, value);
        await settle(timing);
        expect(`[mirror-add] ${api} ${name}`, inner?.getAttribute(name) === value && host.getAttribute(name) === value,
          { host: host.getAttribute(name), inner: inner?.getAttribute(name) ?? null });
        remove(host, name);
        await settle(timing);
        expect(`[mirror-remove] ${api} ${name}`, !host.hasAttribute(name) && !inner?.hasAttribute(name),
          { host: host.hasAttribute(name), inner: inner?.hasAttribute(name) });
        expect(`[host-only] ${api} ${name}`, host.getAttribute("title") === "Host title" && host.dataset.k === "v" &&
          host.getAttribute("tabindex") === "0" && !["title", "data-k", "tabindex"].some((other) => inner?.hasAttribute(other)));
        host.remove();
      }
    }

    const markup = '<vllnt-button as-child variant="unstyled" aria-label="Open"><vllnt-badge>New</vllnt-badge></vllnt-button>';
    const nativeSet = Element.prototype.setAttribute;
    const nativeWarn = console.warn;
    const warnings: string[] = [];
    const bound = 40;
    const limit = 200;
    let calls = 0;
    Element.prototype.setAttribute = function (this: Element, name: string, value: string) {
      calls++;
      if (calls <= limit) nativeSet.call(this, name, value);
    };
    console.warn = (...args: unknown[]) => { warnings.push(args.join(" ")); };
    const parts = () => {
      const button = scratch.querySelector("vllnt-button");
      const badge = scratch.querySelector("vllnt-badge");
      return { button, badge, buttonRoot: button && rootOf(button), badgeRoot: badge && rootOf(badge) };
    };
    const element = (tag: string) => {
      const host = document.createElement(tag);
      if (tag === "vllnt-button") {
        host.setAttribute("as-child", "");
        host.setAttribute("variant", "unstyled");
        host.setAttribute("aria-label", "Open");
      }
      host.textContent = "New";
      return host;
    };
    const builds: Record<string, () => Promise<void>> = {
      markup: async () => { scratch.innerHTML = markup; },
      "children-first": async () => {
        const button = element("vllnt-button");
        button.replaceChildren(element("vllnt-badge"));
        scratch.append(button);
      },
      "late-child": async () => {
        const button = element("vllnt-button");
        scratch.append(button);
        await Promise.resolve();
        button.append(element("vllnt-badge"));
      },
    };
    try {
      for (const [name, build] of Object.entries(builds)) {
        scratch.replaceChildren();
        await tick();
        calls = 0;
        warnings.length = 0;
        await build();
        const built = calls;
        await tick();
        const settled = calls;
        counts[name] = [built, settled];
        const { button, badge, buttonRoot, badgeRoot } = parts();
        expect(`[as-child-loop] ${name}`, built <= bound && settled <= bound, { built, settled });
        expect(`[as-child-own-root] ${name}`, !!badge && buttonRoot?.localName === "button" && buttonRoot.parentNode === button &&
          buttonRoot.contains(badge) && buttonRoot !== badge, { root: buttonRoot?.localName, adopted: buttonRoot === badge });
        expect(`[as-child-label] ${name}`, buttonRoot?.getAttribute("aria-label") === "Open", buttonRoot?.getAttribute("aria-label"));
        expect(`[as-child-nested-untouched] ${name}`, !!badge && !badge.hasAttribute("aria-label") &&
          badgeRoot?.localName === "span" && !badgeRoot.hasAttribute("aria-label"));
        expect(`[as-child-warning] ${name}`, warnings.length === 1 && warnings[0]!.includes("as-child"), warnings);
        button?.setAttribute("aria-label", "Close");
        button?.setAttribute("variant", "outline");
        await tick();
        expect(`[as-child-update] ${name}`, buttonRoot?.getAttribute("aria-label") === "Close" && warnings.length === 1 &&
          !badge?.hasAttribute("aria-label") && calls <= bound, { label: buttonRoot?.getAttribute("aria-label"), warnings: warnings.length, calls });
      }
    } finally {
      Element.prototype.setAttribute = nativeSet;
      console.warn = nativeWarn;
    }

    for (const tag of tags) {
      const host = create(tag);
      host.setAttribute("aria-label", "Label");
      host.setAttribute("title", "Title");
      scratch.append(host);
      await tick();
      const records: string[] = [];
      const watcher = new MutationObserver((list) => { records.push(...list.map((record) => String(record.attributeName))); });
      watcher.observe(rootOf(host)!, { attributes: true });
      host.setAttribute("data-noise", "1");
      await tick();
      watcher.disconnect();
      expect(`[unchanged-write] ${tag}`, records.length === 0, records);
      host.remove();
    }
    scratch.remove();
    return { failures, counts };
  });
  assert.deepEqual(failures, [], `[host-attributes] ${failures.length} Chromium checks failed\n${failures.join("\n")}`);
  console.log(`WC host attributes, slots, removal APIs and nested hosts passed (setAttribute calls ${JSON.stringify(counts)})`);
}
