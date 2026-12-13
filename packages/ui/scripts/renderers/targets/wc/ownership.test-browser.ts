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
];

function sequences(): Sequence[] {
  const result = [...fixed];
  for (const component of ["button", "badge", "heading"] as const) {
    const always = ["root-add", "root-remove", "style", "disconnect"];
    const choices = component === "button" ? [...always, "toggle", "anchor", "remove-anchor", "attribute",
      "remove-attribute", "remove-host-attribute", "host-add", "host-remove"] : always;
    for (let seed = 1; seed <= 320; seed++) {
      let state = seed;
      const roll = (max: number) => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return (state >>> 16) % max;
      };
      const moves: Move[] = Array.from({ length: 8 }, () => [choices[roll(choices.length)]!, roll(4)]);
      result.push({ component, seed, moves });
    }
  }
  return result;
}

export async function checkWCOwnership(page: Page) {
  const cases = sequences();
  const run = async (cases: Sequence[]) => {
    const mount = document.querySelector("main")!;
    const problems = new Map<string, string[]>();
    const native = { button: "button", badge: "span", heading: "h2" };
    const property = { button: "variant", badge: "variant", heading: "size" };
    const alternate = { button: "destructive", badge: "outline", heading: "1" };
    const attribute = ["aria-label", "id", "title", "data-record"];
    const token = ["hidden", "model-forwarded", "model-direct", "model-other"];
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
      let pendingAnchor: Root | undefined;
      const transferred = new Map<string, string>();
      const removedOnRoot = new Set<string>();
      const hostClasses = new Set<string>();
      const suppressed = new Set<string>();
      const choose = (next: Root) => {
        current = next;
        roots.add(next);
        suppressed.clear();
        removedOnRoot.clear();
      };
      const props = () => Object.fromEntries([...transferred].filter(([key]) =>
        !(key in current.attrs) && !removedOnRoot.has(key)));
      const tokens = () => {
        const expected = new Set([...styles.get(component)![Number(changed)]!, ...current.classes,
          ...[...hostClasses].filter((value) => !suppressed.has(value))]);
        // `hidden` is deliberately a real Tailwind utility and wins over the recipe display class.
        if (expected.has("hidden")) expected.delete("inline-flex");
        return expected;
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
        if (connected) {
          const live = rootOf(host);
          if (!current.node && live?.localName === current.tag) current.node = live;
          compare("live root", live === current.node && live?.parentElement === host, true);
        }
        for (const state of roots) {
          const node = state.node;
          if (!node) continue;
          const active = connected && state === current;
          const expected = { ...state.attrs, ...(active ? props() : {}) };
          if (active && state.tag === "button") expected.type = "button";
          const actual = Object.fromEntries(Array.from(node.attributes, ({ name, value }) => [name, value])
            .filter(([name]) => name !== "class"));
          const label = `${active ? "active" : "released"} ${state.tag}${state.attrs.href ?? ""}`;
          compare(`${label} attributes`, Object.entries(actual).sort(), Object.entries(expected).sort());
          const actualClasses = new Set(node.classList);
          const expectedClasses = active ? tokens() : state.classes;
          compare(`${label} unexpected classes`, [...actualClasses].filter((name) => !expectedClasses.has(name)), []);
          compare(`${label} missing classes`, [...expectedClasses].filter((name) => !actualClasses.has(name)), []);
        }
      };

      mount.append(host);
      check("initial");
      for (const [index, [kind, choice = 0]] of moves.entries()) {
        const value = token[choice]!;
        const key = attribute[choice]!;
        if (kind === "toggle" && connected) {
          slot = !slot;
          host.toggleAttribute("as-child", slot);
          if (!slot && current.tag === "a") choose(root("button"));
          if (slot && pendingAnchor) {
            choose(pendingAnchor);
            pendingAnchor = undefined;
          }
        } else if (kind === "stage-anchor") {
          pendingAnchor = anchors[choice]!;
          host.append(pendingAnchor.node!);
        } else if (kind === "anchor" && slot && connected) {
          const next = anchors[choice % anchors.length]!;
          // Appending a second direct child exercises adoption without a transient empty slot.
          if (current !== next) {
            host.append(next.node!);
            choose(next);
          }
        } else if (kind === "remove-anchor" && current.tag === "a" && connected) {
          current.node!.remove();
          choose(root("button"));
        } else if (kind === "attribute" && connected) {
          const content = `host-${index}`;
          transferred.set(key, content);
          removedOnRoot.delete(key);
          host.setAttribute(key, content);
        } else if (kind === "remove-attribute" && connected && transferred.has(key) && !(key in current.attrs)) {
          // Once moved, an attribute is edited on the semantic root.
          current.node!.removeAttribute(key);
          removedOnRoot.add(key);
        } else if (kind === "remove-host-attribute" && connected) {
          host.setAttribute(key, "pending");
          host.removeAttribute(key);
          transferred.delete(key);
        } else if (kind === "host-add") {
          host.classList.add(value);
          if (!hostClasses.has(value)) suppressed.delete(value);
          hostClasses.add(value);
        } else if (kind === "host-remove") {
          host.classList.remove(value);
          hostClasses.delete(value);
          suppressed.delete(value);
        } else if (kind === "root-add") {
          if (!connected || !tokens().has(value)) {
            current.node!.classList.add(value);
            current.classes.add(value);
          }
        } else if (kind === "root-remove") {
          current.node!.classList.remove(value);
          current.classes.delete(value);
          if (connected && hostClasses.has(value)) suppressed.add(value);
        } else if (kind === "style") {
          changed = !changed;
          if (changed) host.setAttribute(property[component], alternate[component]);
          else host.removeAttribute(property[component]);
        } else if (kind === "disconnect") {
          connected = !connected;
          if (connected) mount.append(host);
          else host.remove();
          suppressed.clear();
          removedOnRoot.clear();
        }
        await Promise.resolve();
        check(`${index + 1} ${kind} ${choice}`);
      }
      host.remove();
    }
    return [...problems];
  };
  // Playwright serializes the function without the name-preservation helper added by tsx.
  await page.addScriptTag({ content: "globalThis.__name = (value) => value;" });
  const failures = await page.evaluate(run, cases);
  assert.equal(failures.length, 0, `[root-ownership] ${failures.length}/${cases.length} Chromium sequences failed\n${
    failures.filter(([, messages]) => messages.length).map(([seed, messages]) => `${seed}\n${messages.join("\n")}`).join("\n")}`);
  console.log(`WC root ownership passed ${cases.length} deterministic Chromium sequences`);
}
