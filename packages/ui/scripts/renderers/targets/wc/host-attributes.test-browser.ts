import assert from "node:assert/strict";

import axe from "axe-core";
import type { Page } from "playwright";

/** Button's named mirror, each with a sample value. This list is the test's own oracle, independent of the definition. */
const mirrored: readonly (readonly [string, string])[] = [
  ["disabled", ""], ["type", "submit"], ["form", "settings"], ["name", "intent"], ["value", "save"], ["title", "Delete"],
  ["popovertarget", "pop"], ["popovertargetaction", "hide"], ["commandfor", "pop"], ["command", "toggle-popover"],
  ["formaction", "/override"], ["formmethod", "post"], ["formenctype", "multipart/form-data"], ["formnovalidate", ""],
  ["formtarget", "_blank"], ["autofocus", ""],
  ["aria-label", "Label"], ["aria-labelledby", "note"], ["aria-describedby", "note"], ["aria-description", "Describes"],
  ["aria-pressed", "true"], ["aria-expanded", "false"], ["aria-haspopup", "menu"], ["aria-controls", "pop"],
  ["aria-current", "page"], ["aria-disabled", "true"], ["aria-hidden", "true"], ["aria-keyshortcuts", "Alt+K"],
  ["aria-roledescription", "toggle"], ["aria-details", "note"],
];
const structural = ["aria-live", "aria-atomic", "aria-relevant", "aria-busy", "aria-owns", "aria-activedescendant", "aria-flowto"];

const icons = `<section id="round8">
<vllnt-button id="r8-title" size="icon" title="Delete"><svg aria-hidden="true" width="16" height="16"><circle cx="8" cy="8" r="6"></circle></svg></vllnt-button>
<vllnt-button id="r8-label" size="icon" aria-label="Archive"><svg aria-hidden="true" width="16" height="16"><circle cx="8" cy="8" r="6"></circle></svg></vllnt-button>
<div id="r8-pop" popover>Popover</div>
<vllnt-button id="r8-open" popovertarget="r8-pop">Open</vllnt-button>
<vllnt-button id="r8-command">Command</vllnt-button>
<form id="r8-form"><input name="required" required>
<vllnt-button id="r8-submit" type="submit" formnovalidate formaction="/override" formmethod="post" formenctype="multipart/form-data" formtarget="_blank">Send</vllnt-button>
<vllnt-button id="r8-validate" type="submit">Validate</vllnt-button></form>
</section>`;

/** The host keeps what it does not mirror, Button mirrors a named list at once, and nested hosts never loop. */
export async function checkWCHostAttributes(page: Page) {
  // Playwright serializes the function without the name-preservation helper added by tsx.
  await page.addScriptTag({ content: "globalThis.__name = (value) => value;" });
  const { failures, counts } = await page.evaluate(async ({ mirrored, structural }) => {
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

    for (const tag of ["vllnt-badge", "vllnt-heading"] as const) {
      const host = create(tag);
      host.setAttribute("aria-label", "Label");
      host.setAttribute("title", "Title");
      host.setAttribute("name", "intent");
      scratch.append(host);
      expect(`[keep-on-host] ${tag}`, ["aria-label", "title", "name"].every((name) => host.hasAttribute(name) &&
        !rootOf(host)?.hasAttribute(name)), Array.from(rootOf(host)?.attributes ?? [], ({ name }) => name));
      host.remove();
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
    const kept = [["role", "group"], ["tabindex", "0"], ["data-k", "v"], ["aria-live", "polite"]] as const;
    for (const [api, remove] of Object.entries(removers)) {
      for (const [name, value] of mirrored) {
        const host = create("vllnt-button");
        for (const [other, otherValue] of kept) host.setAttribute(other, otherValue);
        scratch.append(host);
        const inner = rootOf(host);
        host.setAttribute(name, value);
        expect(`[mirror-add] ${api} ${name}`, inner?.getAttribute(name) === value && host.getAttribute(name) === value,
          { host: host.getAttribute(name), inner: inner?.getAttribute(name) ?? null });
        remove(host, name);
        expect(`[mirror-remove] ${api} ${name}`, !host.hasAttribute(name) && inner?.getAttribute(name) === (name === "type" ? "button" : null),
          { host: host.hasAttribute(name), inner: inner?.getAttribute(name) ?? null });
        expect(`[host-only] ${api} ${name}`, kept.every(([other, otherValue]) => host.getAttribute(other) === otherValue &&
          !inner?.hasAttribute(other)));
        host.remove();
      }
    }

    for (const name of structural) {
      const host = create("vllnt-button");
      scratch.append(host);
      host.setAttribute(name, "polite");
      const same = !rootOf(host)?.hasAttribute(name);
      await tick();
      expect(`[aria-host-only] ${name}`, host.getAttribute(name) === "polite" && same && !rootOf(host)?.hasAttribute(name),
        { host: host.getAttribute(name), sameTask: same, settled: rootOf(host)?.getAttribute(name) ?? null });
      host.remove();
    }

    const labelled = create("vllnt-button");
    scratch.append(labelled);
    labelled.setAttribute("aria-label", "A1");
    labelled.setAttribute("aria-label", "A2");
    expect("[sync-aria-write]", rootOf(labelled)?.getAttribute("aria-label") === "A2", rootOf(labelled)?.getAttribute("aria-label"));
    labelled.setAttribute("aria-hidden", "true");
    await tick();
    labelled.removeAttribute("aria-hidden");
    rootOf(labelled)?.focus();
    expect("[aria-hidden-removal-focus]", !rootOf(labelled)?.hasAttribute("aria-hidden") && document.activeElement === rootOf(labelled),
      { stale: rootOf(labelled)?.getAttribute("aria-hidden") ?? null, focused: document.activeElement === rootOf(labelled) });
    labelled.remove();

    const link = document.createElement("vllnt-button");
    link.setAttribute("as-child", "");
    link.setAttribute("aria-label", "Open");
    link.innerHTML = '<a href="#z" class="child-class" data-keep="1">Link text</a>';
    const anchor = link.querySelector("a")!;
    const authored = anchor.outerHTML;
    scratch.append(link);
    const wrapped = (step: string) => {
      const root = rootOf(link);
      expect(`[as-child-on] ${step}`, root === anchor && anchor.parentNode === link && link.textContent === "Link text" &&
        anchor.getAttribute("aria-label") === "Open" && anchor.getAttribute("href") === "#z",
        { root: root?.localName, text: link.textContent, label: anchor.getAttribute("aria-label") });
    };
    const released = (step: string) => {
      const root = rootOf(link);
      expect(`[as-child-off] ${step}`, root?.localName === "button" && root.parentNode === link && anchor.parentNode === root &&
        link.querySelectorAll("a").length === 1 && link.textContent === "Link text" && root.getAttribute("aria-label") === "Open",
        { root: root?.localName, anchorParent: anchor.parentElement?.localName ?? null, text: link.textContent });
      expect(`[as-child-restored] ${step}`, anchor.outerHTML === authored, anchor.outerHTML);
    };
    wrapped("start");
    for (const round of [1, 2]) {
      link.toggleAttribute("as-child", false);
      released(`round ${round}`);
      link.toggleAttribute("as-child", true);
      wrapped(`round ${round}`);
    }
    link.toggleAttribute("as-child", false);
    await tick();
    released("settled");
    link.remove();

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
      host.setAttribute("aria-label", "Label");
      host.setAttribute("title", "Title");
      await tick();
      watcher.disconnect();
      expect(`[unchanged-write] ${tag}`, records.length === 0, records);
      host.remove();
    }
    scratch.remove();
    return { failures, counts };
  }, { mirrored, structural });

  const outside: string[] = [];
  const check = (label: string, condition: unknown, detail?: unknown) => {
    if (!condition) outside.push(detail === undefined ? label : `${label} ${JSON.stringify(detail)}`);
  };
  await page.evaluate((markup) => {
    document.querySelector("main")!.insertAdjacentHTML("beforeend", markup);
    const form = document.getElementById("r8-form")!;
    const submits: string[][] = [];
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const { submitter } = event as SubmitEvent;
      if (submitter instanceof HTMLButtonElement) submits.push([submitter.formAction, submitter.formMethod, submitter.formEnctype, submitter.formTarget]);
    });
    Reflect.set(window, "round8Submits", submits);
  }, icons);
  check("[accessible-name] title", await page.getByRole("button", { name: "Delete" }).count() === 1,
    await page.getByRole("button", { name: "Delete" }).count());
  check("[accessible-name] aria-label", await page.getByRole("button", { name: "Archive" }).count() === 1,
    await page.getByRole("button", { name: "Archive" }).count());
  await page.addScriptTag({ content: axe.source });
  const nameViolations = await page.evaluate(async () => {
    const browserAxe: typeof axe = Reflect.get(window, "axe");
    const { violations } = await browserAxe.run("#round8", { runOnly: { type: "rule", values: ["button-name"] } });
    return violations.flatMap(({ nodes }) => nodes.map(({ target }) => target.join(" ")));
  });
  check("[axe-button-name]", nameViolations.length === 0, nameViolations);

  const popoverOpen = () => page.evaluate(() => document.getElementById("r8-pop")!.matches(":popover-open"));
  await page.locator("#r8-open button").click();
  check("[popover-opens]", await popoverOpen(), await popoverOpen());
  await page.evaluate(() => { document.getElementById("r8-open")!.setAttribute("popovertargetaction", "hide"); });
  await page.locator("#r8-open button").click();
  check("[popover-action-hide]", !await popoverOpen(), await popoverOpen());
  await page.evaluate(() => { document.getElementById("r8-open")!.removeAttribute("popovertargetaction"); });
  await page.evaluate(() => { document.getElementById("r8-open")!.removeAttribute("popovertarget"); });
  await page.locator("#r8-open button").click();
  check("[popover-target-removed]", !await popoverOpen(), await popoverOpen());

  const commandSupported = await page.evaluate(() => "commandForElement" in HTMLButtonElement.prototype);
  if (commandSupported) {
    await page.evaluate(() => {
      const host = document.getElementById("r8-command")!;
      host.setAttribute("commandfor", "r8-pop");
      host.setAttribute("command", "toggle-popover");
    });
    await page.locator("#r8-command button").click();
    check("[command-opens]", await popoverOpen(), await popoverOpen());
  }

  await page.locator("#r8-submit button").click();
  await page.locator("#r8-validate button").click();
  const submits = await page.evaluate(() => Reflect.get(window, "round8Submits"));
  check("[form-attributes]", submits.length === 1 && submits[0][0].endsWith("/override") && submits[0][1] === "post" &&
    submits[0][2] === "multipart/form-data" && submits[0][3] === "_blank", submits);
  await page.evaluate(() => { document.getElementById("round8")!.remove(); });

  const problems = [...failures, ...outside];
  assert.deepEqual(problems, [], `[host-attributes] ${problems.length} Chromium checks failed\n${problems.join("\n")}`);
  console.log(`WC host attributes, slots, removal APIs and nested hosts passed (setAttribute calls ${JSON.stringify(counts)}, command ${commandSupported ? "checked" : "unsupported"})`);
}
