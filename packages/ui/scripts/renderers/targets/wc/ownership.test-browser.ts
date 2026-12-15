import assert from "node:assert/strict";

import type { Page } from "playwright";

type Component = "button" | "badge" | "heading";
type Move = [kind: string, value?: number];
type Sequence = { component: Component; seed: string | number; moves: Move[] };

const fixed: Sequence[] = [
  { component: "button", seed: "second-anchor", moves: [["toggle"], ["anchor", 0], ["attribute", 0],
    ["toggle"], ["toggle"], ["anchor", 1], ["attribute", 0]] },
  { component: "button", seed: "remove-forwarded-class", moves: [["host-add", 0], ["root-remove", 0],
    ["style"], ["host-add", 1], ["host-remove", 0], ["host-add", 0]] },
  { component: "button", seed: "reuse-anchor", moves: [["toggle"], ["anchor", 0], ["toggle"],
    ["toggle"], ["anchor", 1], ["style"], ["remove-anchor"], ["anchor", 0]] },
  { component: "button", seed: "late-anchor", moves: [["toggle"], ["attribute", 0], ["attribute", 1],
    ["attribute", 2], ["anchor", 0], ["attribute", 0], ["disconnect"], ["disconnect"]] },
  { component: "button", seed: "anchor-before-toggle", moves: [["toggle"], ["anchor", 0], ["toggle"],
    ["stage-anchor", 1], ["toggle"], ["attribute", 0]] },
  { component: "button", seed: "move-edited-label", moves: [["toggle"], ["anchor", 1], ["attribute", 0],
    ["style"], ["root-attribute", 0], ["disconnect"], ["disconnect"]] },
  { component: "button", seed: "move-removed-label", moves: [["toggle"], ["anchor", 1], ["attribute", 0],
    ["style"], ["remove-attribute", 0], ["disconnect"], ["disconnect"]] },
  { component: "button", seed: "move-suppressed-class", moves: [["toggle"], ["anchor", 1], ["host-add", 0],
    ["root-remove", 0], ["disconnect"], ["disconnect"]] },
  { component: "button", seed: "move-host-writes", moves: [["attribute", 0], ["attribute", 1],
    ["style"], ["root-attribute", 0], ["disconnect"], ["attribute", 0], ["remove-host-attribute", 1], ["disconnect"]] },
  { component: "button", seed: "synchronous-host-class", moves: [["host-add", 0], ["root-remove", 0],
    ["disconnect"], ["readd-host-class", 0], ["disconnect"]] },
  { component: "button", seed: "replace-controlled-class-across-move", moves: [["host-add", 0],
    ["replace-root-display"], ["disconnect"], ["readd-host-class", 0], ["disconnect"]] },
  { component: "button", seed: "move-detached-edits", moves: [["toggle"], ["anchor", 1], ["attribute", 0],
    ["host-add", 0], ["disconnect"], ["root-attribute", 0], ["root-remove", 0], ["disconnect"]] },
  { component: "button", seed: "move-mirrored-attribute", moves: [["attribute", 4], ["root-attribute", 4],
    ["disconnect"], ["disconnect"], ["disconnect"], ["remove-host-attribute", 4], ["disconnect"]] },
  { component: "button", seed: "mirror-aria-removal-apis", moves: [["attribute", 0], ["toggle-host-attribute", 0],
    ["attribute", 0], ["remove-host-item", 0], ["attribute", 0], ["reflect-host-attribute", 0], ["attribute", 0],
    ["remove-host-attribute", 0]] },
  { component: "button", seed: "mirror-name-removal-apis", moves: [["attribute", 4], ["toggle-host-attribute", 4],
    ["attribute", 4], ["remove-host-item", 4], ["attribute", 4], ["reflect-host-attribute", 4], ["attribute", 4],
    ["remove-host-attribute", 4]] },
  { component: "button", seed: "mirror-title-removal-apis", moves: [["attribute", 2], ["toggle-host-attribute", 2],
    ["attribute", 2], ["remove-host-item", 2], ["attribute", 2], ["reflect-host-attribute", 2], ["attribute", 2],
    ["remove-host-attribute", 2]] },
  { component: "button", seed: "mirror-popovertarget-removal-apis", moves: [["attribute", 8], ["toggle-host-attribute", 8],
    ["attribute", 8], ["remove-host-item", 8], ["attribute", 8], ["reflect-host-attribute", 8], ["attribute", 8],
    ["remove-host-attribute", 8]] },
  { component: "button", seed: "structural-aria-stays-on-host", moves: [["attribute", 7], ["toggle-host-attribute", 7],
    ["attribute", 7], ["remove-host-item", 7], ["attribute", 7], ["disconnect"], ["remove-host-attribute", 7]] },
  { component: "button", seed: "mirror-removal-while-detached", moves: [["attribute", 0], ["disconnect"],
    ["toggle-host-attribute", 0], ["attribute", 0], ["disconnect"], ["reflect-host-attribute", 0], ["disconnect"],
    ["disconnect"]] },
  { component: "button", seed: "move-released-anchor", moves: [["toggle"], ["anchor", 0], ["attribute", 0],
    ["disconnect"], ["detach-anchor"], ["disconnect"], ["anchor", 0]] },
  { component: "button", seed: "remove-before-disconnect", moves: [["toggle"], ["stage-anchor", 0], ["style"],
    ["attribute", 0], ["style"], ["remove-anchor"], ["disconnect"]] },
];

/** Host dimensions against a different direct root edit, as `w-10 h-10` against `size-11` and back. */
const dimensions: Record<string, Move[]> = {
  "pair-to-size": [["host-dimensions", 0], ["root-dimensions", 1], ["disconnect"], ["disconnect"]],
  "size-to-pair": [["host-dimensions", 1], ["root-dimensions", 0], ["disconnect"], ["disconnect"]],
};

/** Attributes no component mirrors: the host keeps each one, whichever API sets or removes it. */
const hostOnly: Move[] = [["attribute", 1], ["attribute", 3], ["attribute", 5], ["attribute", 6], ["attribute", 7],
  ["reflect-host-attribute", 5], ["reflect-host-attribute", 3], ["toggle-host-attribute", 1],
  ["remove-host-item", 7], ["attribute", 3], ["attribute", 5], ["disconnect"], ["attribute", 6], ["disconnect"]];

function sequences(): Sequence[] {
  const result = [...fixed];
  for (const component of ["button", "badge", "heading"] as const) {
    for (const [seed, moves] of Object.entries(dimensions)) result.push({ component, seed, moves });
    result.push({ component, seed: "host-only-attributes", moves: hostOnly });
    const always = ["root-add", "root-remove", "remove-recipe", "style", "disconnect", "host-add", "host-remove",
      "attribute", "remove-attribute", "remove-host-attribute", "toggle-host-attribute", "remove-host-item",
      "reflect-host-attribute", "root-attribute", "local-attribute"];
    const choices = component === "button" ? [...always, "toggle", "anchor", "remove-anchor"] : always;
    for (let seed = 1; seed <= 320; seed++) {
      let state = seed;
      const roll = (max: number) => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return (state >>> 16) % max;
      };
      const moves: Move[] = Array.from({ length: 8 }, () => [choices[roll(choices.length)]!, roll(9)]);
      result.push({ component, seed, moves });
    }
  }
  return result;
}

export async function checkWCOwnership(page: Page) {
  const cases = sequences();
  const run = async ({ cases, yielding }: { cases: Sequence[]; yielding: boolean }) => {
    const mount = document.querySelector("main")!;
    const problems = new Map<string, string[]>();
    const native = { button: "button", badge: "span", heading: "h2" };
    const property = { button: "variant", badge: "variant", heading: "size" };
    const alternate = { button: "destructive", badge: "outline", heading: "1" };
    const attribute = ["aria-label", "id", "title", "data-record", "name", "hidden", "slot", "aria-live", "popovertarget"];
    const mirrored = (component: Component, name: string) =>
      component === "button" && ["aria-label", "title", "name", "popovertarget"].includes(name);
    const token = ["hidden", "model-forwarded", "model-direct", "model-other"];
    const utilities = [["w-10", "h-10"], ["size-11"]];
    const rootOf = (host: HTMLElement): HTMLElement | null => Reflect.get(host, "root");
    const styles = new Map<Component, string[][]>();
    for (const component of ["button", "badge", "heading"] as const) {
      // Fresh instances supply only the recipes. No ownership transition uses them as its oracle.
      styles.set(component, [false, true].map((changed) => {
        const fresh = document.createElement(`vllnt-${component}`);
        if (changed) fresh.setAttribute(property[component], alternate[component]);
        mount.append(fresh);
        const tokens = [...rootOf(fresh)!.classList];
        fresh.remove();
        return tokens;
      }));
    }

    // Transfer across owners in one task, with no artificial prop change to flush the slot observer.
    const first = document.createElement("vllnt-button");
    first.setAttribute("as-child", "");
    first.setAttribute("aria-label", "Open details");
    const anchor = document.createElement("a");
    anchor.href = "#handoff";
    anchor.className = "original-child";
    first.append(anchor);
    mount.append(first);
    first.remove();
    anchor.className = "edited-child";
    anchor.setAttribute("data-edit", "discard");
    if (yielding) await Promise.resolve();
    const second = document.createElement("vllnt-button");
    second.setAttribute("as-child", "");
    second.setAttribute("aria-label", "Close details");
    second.append(anchor);
    if (yielding) await Promise.resolve();
    mount.append(second);
    const beforeObservers = anchor.getAttribute("aria-label");
    await Promise.resolve();
    const afterObservers = anchor.getAttribute("aria-label");
    if (rootOf(second) !== anchor || beforeObservers !== "Close details" || afterObservers !== "Close details") {
      problems.set("button/stale-owner-label", [`expected Close details before and after observers, got ${beforeObservers}, ${afterObservers}`]);
    }
    if (!anchor.classList.contains("original-child") || anchor.classList.contains("edited-child") || anchor.hasAttribute("data-edit")) {
      const failures = problems.get("button/stale-owner-label") ?? [];
      problems.set("button/stale-owner-label", [...failures, "handoff did not restore the original child snapshot"]);
    }
    second.remove();

    for (const { component, seed, moves } of cases) {
      type Root = { tag: string; attrs: Record<string, string>; classes: Set<string>; node?: HTMLElement };
      const host = document.createElement(`vllnt-${component}`);
      const root = (tag: string, attrs: Record<string, string> = {}, classes: string[] = []): Root =>
        ({ tag, attrs, classes: new Set(classes) });
      const element = (state: Root) => {
        const node = document.createElement(state.tag);
        for (const [key, value] of Object.entries(state.attrs)) node.setAttribute(key, value);
        if (state.classes.size) node.className = [...state.classes].join(" ");
        return node;
      };
      const anchors = [root("a", { href: "#first", title: "First title", "data-record": "first" }, ["first-class"]),
        root("a", { href: "#second" }, ["second-class"])];
      for (const anchor of anchors) anchor.node = element(anchor);
      const roots = new Set<Root>();
      let current = root(native[component]);
      if (component !== "button") {
        current.classes.add("authored-class");
        current.node = element(current);
        host.append(current.node);
      }
      roots.add(current);
      let connected = true;
      let slot = false;
      let changed = false;
      let attached = true;
      let staged: Root[] = [];
      let nested: Root[] = [];
      const hostAttrs = new Map<string, string>();
      const hostClasses = new Set<string>();
      let painted = { attrs: {} as Record<string, string>, classes: new Set<string>() };
      const snapshot = () => ({ attrs: { ...current.attrs }, classes: new Set(current.classes) });
      const output = () => {
        const classes = new Set([...styles.get(component)![Number(changed)]!, ...hostClasses, ...current.classes]);
        // The fixture uses only these two utility conflicts in its inputs.
        if (classes.has("hidden")) classes.delete("inline-flex");
        if (classes.has("size-11")) for (const name of utilities[0]!) classes.delete(name);
        const transferred = [...hostAttrs].filter(([name]) => mirrored(component, name));
        const attrs = { ...(current.tag === "button" && { type: "button" }),
          ...Object.fromEntries(transferred), ...current.attrs };
        return { attrs, classes };
      };
      const reconcile = () => {
        if (!connected) {
          if (!attached) {
            current = root(native[component]);
          }
          return;
        }
        const next = slot ? staged.shift() ?? (current.tag === "button" ? nested.shift() : undefined) : undefined;
        if (!attached || next || (!slot && current.tag === "a")) {
          if (current.tag === "a" || !attached) nested = !slot && attached && current.tag === "a" ? [current] : [];
          current = next ?? root(native[component]);
          roots.add(current);
          attached = true;
        }
        nested.push(...staged);
        staged = [];
        painted = output();
      };
      const check = (step: string) => {
        const compare = (label: string, got: unknown, want: unknown) => {
          if (JSON.stringify(got) !== JSON.stringify(want)) {
            const id = `${component}/${seed}`;
            const failures = problems.get(id) ?? [];
            if (typeof seed === "string" || (problems.size < 20 && failures.length < 2)) {
              failures.push(`${step} ${label}: ${JSON.stringify(got)} != ${JSON.stringify(want)}`);
            }
            problems.set(id, failures);
          }
        };
        compare("host attributes", attribute.map((name) => host.getAttribute(name)),
          attribute.map((name) => hostAttrs.get(name) ?? null));
        const live = rootOf(host);
        if (attached && !current.node && live?.localName === current.tag) current.node = live;
        if (attached) compare("live root", live === current.node && live?.parentElement === host, true);
        if (attached && current.tag === "button") {
          for (const entry of nested) if (entry.node) compare(`nested ${entry.attrs.href}`, entry.node.parentNode === live, true);
        }
        for (const state of roots) {
          const node = state.node;
          if (!node) continue;
          const active = state === current;
          const actual = Object.fromEntries(Array.from(node.attributes, ({ name, value }) => [name, value])
            .filter(([name]) => name !== "class"));
          const label = `${active ? "active" : "released"} ${state.tag}${state.attrs.href ?? ""}`;
          compare(`${label} attributes`, Object.entries(actual).sort(),
            Object.entries(active ? painted.attrs : state.attrs).sort());
          const actualClasses = [...node.classList].sort();
          compare(`${label} classes`, actualClasses, [...(active ? painted.classes : state.classes)].sort());
        }
      };
      const settled = () => {
        reconcile();
        if (!connected && !attached && rootOf(host)) {
          const id = `${component}/${seed}`;
          problems.set(id, ["detached host retained a released root"]);
        }
      };

      mount.append(host);
      reconcile();
      check("initial");
      for (const [index, [kind, choice = 0]] of moves.entries()) {
        const value = token[choice % token.length]!;
        const key = attribute[choice]!;
        let synchronous = false;
        if (kind === "toggle" && connected) {
          slot = !slot;
          host.toggleAttribute("as-child", slot);
          synchronous = true;
        } else if (kind === "stage-anchor" || (kind === "anchor" && slot && connected)) {
          const next = anchors[choice % anchors.length]!;
          if (next !== current) {
            host.append(next.node!);
            staged = [...staged.filter((entry) => entry !== next), next];
            nested = nested.filter((entry) => entry !== next);
          }
        } else if ((kind === "detach-anchor" || (kind === "remove-anchor" && connected)) && current.tag === "a") {
          current.node!.remove();
          attached = false;
        } else if (kind === "attribute") {
          const content = typeof seed === "string" && key === "aria-label" && !hostAttrs.has(key) ? "Open" : `host-${index}`;
          hostAttrs.set(key, content);
          host.setAttribute(key, content);
          synchronous = mirrored(component, key);
        } else if ((kind === "remove-attribute" || kind === "root-attribute") &&
          current.node && key in painted.attrs && !(key in current.attrs)) {
          if (kind === "remove-attribute") {
            current.node.removeAttribute(key);
            delete painted.attrs[key];
          } else {
            current.node.setAttribute(key, "Close");
            painted.attrs[key] = "Close";
          }
        } else if (kind === "remove-host-attribute" || kind === "toggle-host-attribute" ||
          kind === "remove-host-item" || kind === "reflect-host-attribute") {
          const present = hostAttrs.has(key);
          if (kind === "remove-host-attribute") host.removeAttribute(key);
          else if (kind === "toggle-host-attribute") host.toggleAttribute(key, false);
          else if (kind === "remove-host-item") {
            if (host.hasAttribute(key)) host.attributes.removeNamedItem(key);
          } else if (key === "aria-label") host.ariaLabel = null;
          else if (key === "hidden") host.hidden = false;
          else if (key === "data-record") delete host.dataset.record;
          else host.removeAttribute(key);
          hostAttrs.delete(key);
          // Every mirrored attribute is observed, so its removal reaches the root before the call returns.
          synchronous = present && mirrored(component, key);
        } else if (kind === "host-add" || kind === "host-remove") {
          if (kind === "host-add") hostClasses.add(value);
          else hostClasses.delete(value);
          host.className = [...hostClasses].join(" ");
          synchronous = true;
        } else if (kind === "readd-host-class") {
          host.classList.remove(value);
          host.classList.add(value);
          synchronous = true;
        } else if (kind === "replace-root-display") {
          current.node!.classList.replace("hidden", "inline-flex");
          painted.classes.delete("hidden");
          painted.classes.add("inline-flex");
        } else if (kind === "host-dimensions") {
          for (const name of utilities[choice]!) hostClasses.add(name);
          host.className = [...hostClasses].join(" ");
          synchronous = true;
        } else if (kind === "root-dimensions") {
          for (const name of utilities.flat()) {
            current.node!.classList.remove(name);
            painted.classes.delete(name);
          }
          for (const name of utilities[choice]!) {
            current.node!.classList.add(name);
            painted.classes.add(name);
          }
        } else if (kind === "root-add" && current.node) {
          if (!painted.classes.has(value)) {
            current.node.classList.add(value);
            painted.classes.add(value);
          }
        } else if ((kind === "root-remove" || kind === "remove-recipe") && current.node) {
          const removed = kind === "root-remove" ? value : styles.get(component)![Number(changed)]![0]!;
          current.node.classList.remove(removed);
          painted.classes.delete(removed);
        } else if (kind === "local-attribute" && current.node) {
          current.node.setAttribute("data-local", `root-${index}`);
          painted.attrs["data-local"] = `root-${index}`;
        } else if (kind === "style") {
          changed = !changed;
          if (changed) host.setAttribute(property[component], alternate[component]);
          else host.removeAttribute(property[component]);
          synchronous = true;
        } else if (kind === "disconnect") {
          connected = !connected;
          if (connected) {
            mount.append(host);
            synchronous = true;
          } else {
            host.remove();
            painted = snapshot();
            if (!attached) current = root(native[component]);
          }
        }
        if (synchronous && connected) reconcile();
        const step = `${index + 1} ${kind} ${choice}`;
        // Check lifecycle and attribute callbacks before a microtask can hide a stale render.
        check(step);
        if (yielding) {
          await Promise.resolve();
          settled();
          check(`${step} settled`);
        }
      }
      await Promise.resolve();
      settled();
      check("settled");
      if (typeof seed === "number") {
        // Perturb every final state, then ask for a sync without changing the model's inputs.
        const live = rootOf(host);
        live?.setAttribute("class", "model-edited");
        live?.setAttribute("title", "Edited output");
        live?.setAttribute("data-local", "Edited output");
        if (connected) host.className = [...hostClasses].join(" ");
        else {
          connected = true;
          mount.append(host);
        }
        reconcile();
        check("pure output after direct edits");
      }
      host.remove();
    }
    return [...problems];
  };
  // Playwright serializes the function without the name-preservation helper added by tsx.
  await page.addScriptTag({ content: "globalThis.__name = (value) => value;" });
  const failures = [];
  for (const yielding of [true, false]) {
    const mode = yielding ? "microtask" : "synchronous";
    for (const [seed, messages] of await page.evaluate(run, { cases, yielding })) {
      failures.push([`${mode}/${seed}`, messages] as const);
    }
  }
  const runs = 2 * (cases.length + 1);
  assert.equal(failures.length, 0, `[root-ownership] ${failures.length}/${runs} Chromium sequences failed\n${
    failures.map(([seed]) => seed).join(", ")}\n${
    failures.filter(([, messages]) => messages.length).map(([seed, messages]) => `${seed}\n${messages.join("\n")}`).join("\n")}`);
  console.log(`WC root ownership passed ${runs} deterministic Chromium sequences (microtask and synchronous)`);
}
