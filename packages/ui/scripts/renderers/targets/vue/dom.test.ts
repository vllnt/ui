import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";

import { cases } from "../../parity/cases.ts";
import { badgeUnit, canonical, referenceMarkup, units } from "../fixtures.ts";
import { vueNode } from "./fixtures.ts";
import { loadVue } from "./harness.ts";

const { JSDOM }: { JSDOM: new (html: string) => { window: object } } = createRequire(import.meta.url)("jsdom");
const dom = new JSDOM("<!doctype html><body></body>");
for (const name of ["window", "document", "Node", "Element", "HTMLElement", "SVGElement", "Text", "Comment", "Event", "MouseEvent"]) {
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

const vue = await loadVue("client");

function mount(render: () => unknown) {
  const container = document.createElement("div");
  document.body.append(container);
  vue.createApp({ render }).mount(container);
  return container;
}

function exposedRoot(handle: { value: unknown }) {
  assert.ok(typeof handle.value === "object" && handle.value !== null, "Expected a mounted component");
  return Reflect.get(handle.value, "root");
}

test("mounts every case like the React reference", () => {
  const different: { id: string; vue: string[]; react: string[] }[] = [];
  for (const unit of units()) {
    const rendered = canonical(mount(() => vueNode(unit, vue)).innerHTML);
    const reference = canonical(referenceMarkup(unit));
    if (JSON.stringify(rendered) !== JSON.stringify(reference)) different.push({ id: unit.id, vue: rendered, react: reference });
  }
  assert.deepEqual(different.slice(0, 3), []);
});

test("updates the same element in place and leaves nothing of the old attributes", async () => {
  const source = cases.find(({ id }) => id === "edge/attributes-and-update");
  assert.ok(source?.update, "Expected the Badge case with an update");
  const first = badgeUnit(source.id, source.input);
  const next = badgeUnit(source.id, source.update.input);
  const state = vue.reactive({ updated: false });
  const container = mount(() => vueNode(state.updated ? next : first, vue));
  const root = container.firstElementChild;
  assert.deepEqual(canonical(container.innerHTML), canonical(referenceMarkup(first)));
  state.updated = true;
  await vue.nextTick();
  assert.equal(container.firstElementChild, root);
  assert.deepEqual(canonical(container.innerHTML), canonical(referenceMarkup(next)));
});

test("an as-child button runs the child handler, then its own", () => {
  const calls: string[] = [];
  const container = mount(() => vue.h(
    vue.Button,
    { asChild: true, onClick: () => calls.push("button") },
    () => vue.h("a", { href: "#", onClick: () => calls.push("child") }, "Go"),
  ));
  container.querySelector("a")?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  assert.deepEqual(calls, ["child", "button"]);
});

test("an as-child button with no element child renders no element", () => {
  const container = mount(() => vue.h(vue.Button, { asChild: true }, () => "text only"));
  assert.equal(container.firstElementChild, null);
  assert.equal(container.textContent, "");
});

test("an as-child button takes the first element, looking through comments and fragments", () => {
  const container = mount(() => vue.h(vue.Button, { asChild: true }, () => [
    vue.h(vue.Comment, null, "note"),
    vue.h(vue.Fragment, null, [vue.h("a", { href: "#next" }, "Next")]),
  ]));
  assert.equal(container.querySelector("a")?.getAttribute("href"), "#next");
  assert.equal(container.querySelector("button"), null);
});

test("exposes the semantic root, which is the child when the button is as-child", () => {
  const badge = vue.ref<unknown>(null);
  const badgeContainer = mount(() => vue.h(vue.Badge, { ref: badge }, () => "New"));
  assert.equal(exposedRoot(badge), badgeContainer.firstElementChild);
  const button = vue.ref<unknown>(null);
  const buttonContainer = mount(() => vue.h(vue.Button, { asChild: true, ref: button }, () => vue.h("a", { href: "#" }, "Go")));
  assert.equal(exposedRoot(button), buttonContainer.querySelector("a"));
});

test("a button owns type=button, and an as-child element keeps its own semantics", () => {
  assert.equal(mount(() => vue.h(vue.Button, null, () => "Save")).querySelector("button")?.getAttribute("type"), "button");
  assert.equal(mount(() => vue.h(vue.Button, { type: "submit" }, () => "Save")).querySelector("button")?.getAttribute("type"), "submit");
  const link = mount(() => vue.h(vue.Button, { asChild: true }, () => vue.h("a", { href: "#" }, "Go")));
  assert.equal(link.querySelector("a")?.hasAttribute("type"), false);
});

test("takes a bare boolean attribute the way a template writes it", () => {
  const container = mount(() => vue.h(vue.Badge, { dot: "" }, () => "Live"));
  assert.notEqual(container.querySelector("[data-badge-dot]"), null);
});

test("takes Heading levels and sizes as numbers or as the strings a template writes", () => {
  const strings = mount(() => vue.h(vue.Heading, { level: "3", size: "1" }, () => "Title"));
  const numbers = mount(() => vue.h(vue.Heading, { level: 3, size: 1 }, () => "Title"));
  assert.notEqual(strings.querySelector("h3"), null);
  assert.equal(strings.innerHTML, numbers.innerHTML);
});

test("warns when a Heading level or size is not 1 to 6, so an unchecked template cannot render h7 silently", () => {
  const before = warnings.length;
  for (const prop of ["level", "size"]) {
    for (const value of [1, 2, 3, 4, 5, 6, "1", "2", "3", "4", "5", "6"]) {
      mount(() => vue.h(vue.Heading, { [prop]: value }, () => "Title"));
    }
  }
  assert.deepEqual(warnings.splice(before), []);
  for (const prop of ["level", "size"]) {
    for (const value of [7, "7", 0, "3.0"]) {
      mount(() => vue.h(vue.Heading, { [prop]: value }, () => "Title"));
      const raised = warnings.splice(before);
      assert.equal(raised.length, 1, `${prop}=${JSON.stringify(value)} must raise one warning`);
      assert.match(raised[0] ?? "", new RegExp(`custom validator check failed for prop "${prop}"`));
    }
  }
});

test("raises no Vue warning", () => {
  assert.deepEqual(warnings, []);
});
