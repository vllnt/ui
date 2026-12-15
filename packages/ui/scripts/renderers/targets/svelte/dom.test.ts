import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";

import { cases } from "../../parity/cases.ts";
import { badgeUnit, canonical, referenceMarkup, units, type Unit } from "../fixtures.ts";
import type { BehaviorHandle, HostHandle } from "./behavior.ts";
import { loadClient } from "./harness.ts";

const { JSDOM }: { JSDOM: new (html: string) => { window: object } } = createRequire(import.meta.url)("jsdom");
const dom = new JSDOM("<!doctype html><body></body>");
for (const name of ["window", "document", "Node", "Element", "HTMLElement", "SVGElement", "Text", "Comment", "Event", "MouseEvent", "customElements"]) {
  Object.defineProperty(globalThis, name, {
    value: name === "window" ? dom.window : Reflect.get(dom.window, name),
    configurable: true,
    writable: true,
  });
}

const warnings: string[] = [];
console.warn = (...messages: unknown[]) => {
  warnings.push(messages.map(String).join(" "));
};

const svelte = await loadClient("client");

function container() {
  const element = document.createElement("div");
  document.body.append(element);
  return element;
}

function mount({ spec }: Unit) {
  const target = container();
  const host = svelte.mount<HostHandle>(svelte.Host, { target, props: { spec } });
  svelte.flushSync();
  return { container: target, host };
}

function behave(scenario: string, record: (name: string, detail?: string[]) => void = () => undefined) {
  const target = container();
  const handle = svelte.mount<BehaviorHandle>(svelte.Behavior, { target, props: { scenario, record } });
  svelte.flushSync();
  return { container: target, handle };
}

test("compiles without a warning", () => {
  assert.deepEqual(svelte.warnings, []);
});

test("mounts every case like the React reference", () => {
  const different: { id: string; svelte: string[]; react: string[] }[] = [];
  for (const unit of units()) {
    const rendered = canonical(mount(unit).container.innerHTML, { comments: false });
    const reference = canonical(referenceMarkup(unit));
    if (JSON.stringify(rendered) !== JSON.stringify(reference)) different.push({ id: unit.id, svelte: rendered, react: reference });
  }
  assert.deepEqual(different.slice(0, 3), []);
});

test("updates the same element in place and leaves nothing of the old attributes", () => {
  const source = cases.find(({ id }) => id === "edge/attributes-and-update");
  assert.ok(source?.update, "Expected the Badge case with an update");
  const first = badgeUnit(source.id, source.input);
  const next = badgeUnit(source.id, source.update.input);
  const { container: target, host } = mount(first);
  const root = target.firstElementChild;
  assert.deepEqual(canonical(target.innerHTML, { comments: false }), canonical(referenceMarkup(first)));
  host.set(next.spec);
  svelte.flushSync();
  assert.equal(target.firstElementChild, root);
  assert.deepEqual(canonical(target.innerHTML, { comments: false }), canonical(referenceMarkup(next)));
});

test("an as-child button runs the child handler, then its own, and the child keeps its label while the button keeps its title", () => {
  const calls: string[] = [];
  const { container: target } = behave("slot", (name) => calls.push(name));
  const link = target.querySelector("a");
  assert.ok(link, "Expected the child element");
  link.click();
  assert.deepEqual(calls, ["child", "host"]);
  assert.equal(link.getAttribute("aria-label"), "Child label");
  assert.equal(link.getAttribute("title"), "Host title");
  assert.deepEqual(link.className.split(" ").filter((name) => name.endsWith("-class")), ["host-class", "child-class"]);
  assert.equal(target.querySelector("button"), null);
});

test("an as-child button with no child snippet renders no element", () => {
  const { container: target } = behave("no-child");
  assert.equal(target.firstElementChild, null);
  assert.equal(target.textContent, "");
});

test("an as-child disabled button gives its element disabled=\"\", as the React renderer does", () => {
  assert.equal(behave("disabled-link").container.querySelector("a")?.getAttribute("disabled"), "");
});

test("a button owns type=button, and an as-child element keeps its own semantics", () => {
  const { container: target } = behave("types");
  const [plain, submit] = target.querySelectorAll("button");
  assert.equal(plain?.getAttribute("type"), "button");
  assert.equal(submit?.getAttribute("type"), "submit");
  assert.equal(target.querySelector("a")?.hasAttribute("type"), false);
});

test("binds ref to the Badge root, and a reactive dot adds and removes the dot in place", () => {
  const { container: target, handle } = behave("badge");
  const root = target.firstElementChild;
  assert.ok(root, "Expected the Badge root");
  assert.equal(handle.root(), root);
  assert.equal(root.querySelectorAll("[data-badge-dot]").length, 0);
  handle.update({ dot: true });
  svelte.flushSync();
  assert.equal(target.firstElementChild, root);
  assert.equal(root.querySelectorAll("[data-badge-dot]").length, 1);
  handle.update({ dot: false });
  svelte.flushSync();
  assert.equal(target.firstElementChild, root);
  assert.equal(root.querySelectorAll("[data-badge-dot]").length, 0);
});

test("takes a bare boolean attribute the way a template writes it", () => {
  assert.notEqual(behave("bare-dot").container.querySelector("[data-badge-dot]"), null);
});

test("takes Heading levels and sizes as numbers or as the strings a template writes", () => {
  const strings = behave("heading-strings").container;
  const numbers = behave("heading-numbers").container;
  assert.notEqual(strings.querySelector("h3"), null);
  assert.equal(canonical(strings.innerHTML, { comments: false }).join(), canonical(numbers.innerHTML, { comments: false }).join());
});

test("follows a reactive Heading level", () => {
  const { container: target, handle } = behave("heading");
  const tags = [target.firstElementChild?.localName];
  for (const level of [4, "3"]) {
    handle.update({ level });
    svelte.flushSync();
    tags.push(target.firstElementChild?.localName);
  }
  assert.deepEqual(tags, ["h2", "h4", "h3"]);
});

test("unmounting leaves nothing behind", async () => {
  const target = container();
  const handle = svelte.mount<BehaviorHandle>(svelte.Behavior, { target, props: { scenario: "badge", record: () => undefined } });
  svelte.flushSync();
  assert.ok(target.childNodes.length > 0);
  await svelte.unmount(handle);
  assert.equal(target.childNodes.length, 0);
});

test("raises no Svelte warning", () => {
  assert.deepEqual(warnings, []);
});
