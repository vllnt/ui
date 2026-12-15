import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";

import { cases } from "../../parity/cases.ts";
import { badgeUnit, canonical, referenceMarkup, units } from "../fixtures.ts";
import { solidNode } from "./fixtures.ts";
import { loadSolid } from "./harness.ts";

const { JSDOM }: { JSDOM: new (html: string) => { window: object } } = createRequire(import.meta.url)("jsdom");
const dom = new JSDOM("<!doctype html><body></body>");
for (const name of ["window", "document", "Node", "Element", "HTMLElement", "SVGElement", "Text", "Comment", "Event", "MouseEvent", "MutationObserver"]) {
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

const solid = await loadSolid("client", "client");
const { Button, Badge, Dynamic, Heading, createComponent, createSignal } = solid;

function mount(code: () => unknown) {
  const container = document.createElement("div");
  document.body.append(container);
  const dispose = solid.render(code, container);
  return Object.assign(container, { dispose });
}

/** The element a compiled `<a ...>` makes. Its props keep their getters, which is what makes a compiled attribute reactive. */
function link(props: Record<string, unknown>) {
  return createComponent(Dynamic, Object.defineProperties({ component: "a", href: "#" }, Object.getOwnPropertyDescriptors(props)));
}

/** A microtask is not enough for a mutation observer in every DOM, so wait a task. */
function settle() {
  return new Promise((resolve) => setTimeout(resolve));
}

function click(element: Element | null) {
  assert.ok(element, "Expected an element to click");
  element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
}

test("mounts every case like the React reference", () => {
  const different: { id: string; solid: string[]; react: string[] }[] = [];
  for (const unit of units()) {
    const container = mount(() => solidNode(unit, solid));
    const rendered = canonical(container.innerHTML);
    const reference = canonical(referenceMarkup(unit));
    container.dispose();
    if (JSON.stringify(rendered) !== JSON.stringify(reference)) different.push({ id: unit.id, solid: rendered, react: reference });
  }
  assert.deepEqual(different.slice(0, 3), []);
});

test("updates the same element in place and leaves nothing of the old attributes", () => {
  const source = cases.find(({ id }) => id === "edge/attributes-and-update");
  assert.ok(source?.update, "Expected the Badge case with an update");
  const first = badgeUnit(source.id, source.input);
  const next = badgeUnit(source.id, source.update.input);
  const [current, set] = createSignal(first);
  const props: Record<string, unknown> = {};
  for (const name of new Set([...Object.keys(first.spec.props), ...Object.keys(next.spec.props)])) {
    Object.defineProperty(props, name === "className" ? "class" : name, { enumerable: true, get: () => current().spec.props[name] });
  }
  Object.defineProperty(props, "children", { enumerable: true, get: () => current().spec.children });
  const container = mount(() => createComponent(Badge, props));
  const root = container.firstElementChild;
  assert.deepEqual(canonical(container.innerHTML), canonical(referenceMarkup(first)));
  set(next);
  assert.equal(container.firstElementChild, root);
  assert.deepEqual(canonical(container.innerHTML), canonical(referenceMarkup(next)));
});

test("an as-child button runs the child handler, then its own", () => {
  const calls: string[] = [];
  const container = mount(() => createComponent(Button, {
    asChild: true,
    onClick: () => calls.push("button"),
    get children() { return link({ onClick: () => calls.push("child"), children: "Go" }); },
  }));
  click(container.querySelector("a"));
  assert.deepEqual(calls, ["child", "button"]);
});

test("an as-child button keeps the order when the child changes its handler later", () => {
  const calls: string[] = [];
  const [handler, setHandler] = createSignal({ run: () => calls.push("first") });
  const container = mount(() => createComponent(Button, {
    asChild: true,
    onClick: () => calls.push("button"),
    get children() { return link({ get onClick() { return handler().run; }, children: "Go" }); },
  }));
  setHandler({ run: () => calls.push("second") });
  click(container.querySelector("a"));
  assert.deepEqual(calls, ["second", "button"]);
});

/** An element a compiled `<a ...>` made, read the once that it needs to be an element. */
function made(node: unknown) {
  const element = typeof node === "function" ? node() : node;
  assert.ok(element instanceof HTMLElement, "Expected a compiled element");
  return element;
}

/** A button as-child over two elements it takes turns with, and the calls their clicks make. */
function turns() {
  const calls: string[] = [];
  const [which, setWhich] = createSignal(0);
  const elements: HTMLElement[] = [];
  const container = mount(() => {
    elements.push(made(link({ class: "a-own", onClick: () => calls.push("child") })), made(link({ class: "b-own" })));
    return createComponent(Button, {
      asChild: true,
      variant: "unstyled",
      class: "host",
      title: "Host title",
      onClick: () => calls.push("button"),
      get children() { return elements[which()]; },
    });
  });
  const [first, second] = elements;
  assert.ok(first && second);
  return { calls, container, first, second, show: setWhich };
}

test("an as-child button runs its handler once when the first child comes back after another", () => {
  const { calls, first, show } = turns();
  show(1);
  show(0);
  click(first);
  assert.deepEqual(calls, ["child", "button"]);
});

test("an element the button stops using gets back what it had, and has it again when it returns", () => {
  const { first, second, show } = turns();
  assert.deepEqual([first.className, first.getAttribute("title")], ["host a-own", "Host title"]);
  show(1);
  assert.deepEqual([first.className, first.getAttribute("title")], ["a-own", null]);
  assert.deepEqual([second.className, second.getAttribute("title")], ["host b-own", "Host title"]);
  show(0);
  assert.deepEqual([second.className, second.getAttribute("title")], ["b-own", null]);
  assert.deepEqual([first.className, first.getAttribute("title")], ["host a-own", "Host title"]);
});

test("an as-child button runs the child's handler that takes data, then its own", () => {
  const calls: unknown[] = [];
  const container = mount(() => createComponent(Button, {
    asChild: true,
    onClick: [(data: unknown) => calls.push(["button", data]), "host"],
    get children() { return link({ onClick: [(data: unknown) => calls.push(["child", data]), "own"], children: "Go" }); },
  }));
  click(container.querySelector("a"));
  assert.deepEqual(calls, [["child", "own"], ["button", "host"]]);
});

test("an as-child button runs a native listener of the child before its own", () => {
  const calls: string[] = [];
  const container = mount(() => createComponent(Button, {
    asChild: true,
    "on:click": () => calls.push("button"),
    get children() { return link({ "on:click": () => calls.push("child"), children: "Go" }); },
  }));
  click(container.querySelector("a"));
  assert.deepEqual(calls, ["child", "button"]);
});

test("an as-child button with no element child renders no element", () => {
  const container = mount(() => createComponent(Button, { asChild: true, children: "text only" }));
  assert.equal(container.firstElementChild, null);
  assert.equal(container.textContent, "");
});

test("an as-child button takes the first element, looking through arrays and text", () => {
  const container = mount(() => createComponent(Button, {
    asChild: true,
    get children() { return ["note", [link({ href: "#next", children: "Next" })], link({ href: "#after" })]; },
  }));
  assert.equal(container.querySelector("a")?.getAttribute("href"), "#next");
  assert.equal(container.querySelectorAll("a").length, 1);
  assert.equal(container.querySelector("button"), null);
});

test("an as-child button gives its root to ref, which is the child", () => {
  let received: unknown;
  const container = mount(() => createComponent(Button, {
    asChild: true,
    ref: (element: unknown) => { received = element; },
    get children() { return link({ children: "Go" }); },
  }));
  assert.equal(received, container.querySelector("a"));
});

test("an as-child button follows the host's class and the child's class, however either one changes", async () => {
  const [variant, setVariant] = createSignal("link");
  const [own, setOwn] = createSignal("child-a");
  const container = mount(() => createComponent(Button, {
    asChild: true,
    class: "host-class",
    get variant() { return variant(); },
    get children() { return link({ get class() { return own(); }, children: "Go" }); },
  }));
  const anchor = container.querySelector("a");
  assert.ok(anchor);
  const classes = () => anchor.className.split(" ");
  assert.deepEqual(classes().filter((name) => name.endsWith("-class") || name.startsWith("child-")), ["host-class", "child-a"]);
  assert.ok(classes().includes("underline-offset-4"), "Expected the link variant's classes");

  setOwn("child-b");
  await settle();
  assert.deepEqual(classes().filter((name) => name.endsWith("-class") || name.startsWith("child-")), ["host-class", "child-b"]);
  assert.ok(classes().includes("underline-offset-4"), "The child's update must not drop the button's classes");

  setVariant("ghost");
  assert.deepEqual(classes().filter((name) => name.endsWith("-class") || name.startsWith("child-")), ["host-class", "child-b"]);
  assert.ok(classes().includes("hover:bg-accent") && !classes().includes("underline-offset-4"), "Expected the ghost variant's classes");

  setOwn("child-c");
  setVariant("link");
  await settle();
  assert.deepEqual(classes().filter((name) => name.endsWith("-class") || name.startsWith("child-")), ["host-class", "child-c"]);
  assert.ok(classes().includes("underline-offset-4"), "A change on both sides at once keeps both");
});

test("an as-child button gives up the classes of a child that drops its own", async () => {
  const [own, setOwn] = createSignal<string | undefined>("child-a");
  const container = mount(() => createComponent(Button, {
    asChild: true,
    variant: "unstyled",
    class: "host-class",
    get children() { return link({ get class() { return own(); }, children: "Go" }); },
  }));
  const anchor = container.querySelector("a");
  assert.equal(anchor?.className, "host-class child-a");
  setOwn(undefined);
  await settle();
  assert.equal(anchor?.className, "host-class");
});

test("an as-child button follows the attributes it sets, and leaves the ones the child sets", () => {
  const [label, setLabel] = createSignal<string | undefined>("host label");
  const container = mount(() => createComponent(Button, {
    asChild: true,
    id: "host-id",
    title: "Host title",
    get "aria-label"() { return label(); },
    get children() { return link({ title: "Child title", children: "Go" }); },
  }));
  const anchor = container.querySelector("a");
  assert.ok(anchor);
  assert.deepEqual([anchor.id, anchor.title, anchor.getAttribute("aria-label")], ["host-id", "Child title", "host label"]);
  setLabel(undefined);
  assert.equal(anchor.hasAttribute("aria-label"), false);
});

test("an as-child button merges its style into the child's, which wins", () => {
  const container = mount(() => createComponent(Button, {
    asChild: true,
    style: { color: "blue", margin: "1px" },
    get children() { return link({ style: { color: "red" }, children: "Go" }); },
  }));
  const anchor = container.querySelector("a");
  assert.equal(anchor?.style.color, "red");
  assert.equal(anchor?.style.margin, "1px");
});

test("an as-child button takes a style string too", () => {
  const container = mount(() => createComponent(Button, {
    asChild: true,
    style: "color: blue; background-image: url(\"data:image/png;base64,AAAA\")",
    get children() { return link({ children: "Go" }); },
  }));
  const anchor = container.querySelector("a");
  assert.equal(anchor?.style.color, "blue");
  assert.match(anchor?.style.backgroundImage ?? "", /data:image\/png;base64,AAAA/);
});

test("an as-child button follows its child when the child is replaced", () => {
  const [first, setFirst] = createSignal(true);
  const container = mount(() => createComponent(Button, {
    asChild: true,
    class: "host-class",
    get children() { return first() ? link({ id: "one", children: "One" }) : link({ id: "two", children: "Two" }); },
  }));
  assert.equal(container.querySelector("a")?.id, "one");
  setFirst(false);
  const anchor = container.querySelector("a");
  assert.equal(anchor?.id, "two");
  assert.ok(anchor?.classList.contains("host-class"));
  assert.equal(container.querySelectorAll("a").length, 1);
});

test("a button owns type=button, and an as-child element keeps its own semantics", () => {
  assert.equal(mount(() => createComponent(Button, { children: "Save" })).querySelector("button")?.getAttribute("type"), "button");
  assert.equal(mount(() => createComponent(Button, { type: "submit", children: "Save" })).querySelector("button")?.getAttribute("type"), "submit");
  const anchor = mount(() => createComponent(Button, { asChild: true, get children() { return link({ children: "Go" }); } }));
  assert.equal(anchor.querySelector("a")?.hasAttribute("type"), false);
});

test("a disabled button is disabled, and a disabled link carries the attribute", () => {
  const button = mount(() => createComponent(Button, { disabled: true, children: "Save" })).querySelector("button");
  assert.equal(button?.disabled, true);
  assert.equal(button?.getAttribute("disabled"), "");
  const anchor = mount(() => createComponent(Button, { asChild: true, disabled: true, get children() { return link({ children: "Go" }); } })).querySelector("a");
  assert.equal(anchor?.getAttribute("disabled"), "");
});

test("hands the root element to ref", () => {
  const roots: unknown[] = [];
  const badge = mount(() => createComponent(Badge, { ref: (element: unknown) => roots.push(element), children: "New" }));
  const heading = mount(() => createComponent(Heading, { ref: (element: unknown) => roots.push(element), children: "Title" }));
  const button = mount(() => createComponent(Button, { ref: (element: unknown) => roots.push(element), children: "Go" }));
  assert.deepEqual(roots, [badge.firstElementChild, heading.firstElementChild, button.firstElementChild]);
});

test("a badge adds and removes its dot in place", () => {
  const [dot, setDot] = createSignal(false);
  const container = mount(() => createComponent(Badge, { get dot() { return dot(); }, tone: "success", children: "Active" }));
  const root = container.firstElementChild;
  const dots = () => root?.querySelectorAll("[data-badge-dot]").length;
  assert.equal(dots(), 0);
  setDot(true);
  assert.equal(container.firstElementChild, root);
  assert.equal(dots(), 1);
  setDot(false);
  assert.equal(container.firstElementChild, root);
  assert.equal(dots(), 0);
  assert.equal(root?.textContent, "Active");
});

test("takes Heading levels and sizes as numbers or as the strings a template writes, and follows them", () => {
  const strings = mount(() => createComponent(Heading, { level: "3", size: "1", children: "Title" }));
  const numbers = mount(() => createComponent(Heading, { level: 3, size: 1, children: "Title" }));
  assert.notEqual(strings.querySelector("h3"), null);
  assert.equal(strings.innerHTML, numbers.innerHTML);
  const [level, setLevel] = createSignal<number | string>(2);
  const heading = mount(() => createComponent(Heading, { get level() { return level(); }, children: "Title" }));
  const tags = [heading.firstElementChild?.localName];
  for (const next of [4, "3"]) {
    setLevel(next);
    tags.push(heading.firstElementChild?.localName);
  }
  assert.deepEqual(tags, ["h2", "h4", "h3"]);
});

test("a heading follows a class that changes", () => {
  const [name, setName] = createSignal("first");
  const heading = mount(() => createComponent(Heading, { get class() { return name(); }, children: "Title" }));
  assert.ok(heading.firstElementChild?.classList.contains("first"));
  setName("second");
  assert.ok(heading.firstElementChild?.classList.contains("second"));
  assert.ok(!heading.firstElementChild?.classList.contains("first"));
});

test("raises no Solid warning", () => {
  assert.deepEqual(warnings, []);
});
