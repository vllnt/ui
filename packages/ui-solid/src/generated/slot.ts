// Generated from the webRender definitions. Run pnpm renderers generate solid.
import { children, createMemo, createRenderEffect, onCleanup, Show, type JSX } from "solid-js";
import { DelegatedEvents, delegateEvents } from "solid-js/web";

type Props = Record<string, unknown>;
type Target = Element & ElementCSSInlineStyle;
type Handler = (...args: unknown[]) => unknown;

/** The props a button never writes onto its child as attributes. */
const handled = new Set(["children", "class", "classList", "innerHTML", "ref", "style", "textContent"]);

function isFunction(value: unknown): value is Handler {
  return typeof value === "function";
}

function isTarget(node: unknown): node is Target {
  return typeof node === "object" && node !== null && "nodeType" in node && node.nodeType === 1 && "style" in node;
}

/** The first element of what a slot resolved to, looking through arrays. Text is skipped. */
function firstElement(nodes: unknown): Target | undefined {
  if (!Array.isArray(nodes)) return isTarget(nodes) ? nodes : undefined;
  for (const node of nodes) {
    const found = firstElement(node);
    if (found) return found;
  }
  return undefined;
}

function isEvent(key: string) {
  return /^on(?::|[A-Z])/.test(key);
}

function isAttribute(key: string, value: unknown) {
  return !handled.has(key) && !isEvent(key) && !key.includes(":")
    && (typeof value === "string" || typeof value === "number" || typeof value === "boolean");
}

/** A Solid handler is a function, or a `[handler, data]` pair that receives the data first. */
function invoke(handler: unknown, target: Element, event: unknown) {
  if (isFunction(handler)) handler.call(target, event);
  else if (Array.isArray(handler) && isFunction(handler[0])) handler[0].call(target, handler[1], event);
}

/**
 * Run the button's handler for `key` after the child's own, as the React renderer's slot does.
 * Solid runs a delegated handler from `document`, after every listener on the element itself,
 * so a delegated handler joins the child's through the property Solid keeps it in.
 */
function listen(child: Target, key: string, root: Props) {
  const native = key.startsWith("on:");
  const name = native ? key.slice(3) : key.slice(2).toLowerCase();
  if (native || !DelegatedEvents.has(name)) {
    const run = (event: Event) => invoke(root[key], child, event);
    child.addEventListener(name, run);
    onCleanup(() => child.removeEventListener(name, run));
    return;
  }
  const property = `$$${name}`;
  let own: unknown = Reflect.get(child, property);
  const chained = (...args: unknown[]) => {
    if (isFunction(own)) own.apply(child, args);
    invoke(root[key], child, args.at(-1));
  };
  Object.defineProperty(child, property, { configurable: true, get: () => chained, set: (next: unknown) => { own = next; } });
  delegateEvents([name]);
  onCleanup(() => {
    Reflect.deleteProperty(child, property);
    if (own !== undefined) Reflect.set(child, property, own);
  });
}

/** The declarations of a style prop, which is an object of CSS properties or a string. */
function declarations(style: unknown, document: Document) {
  const found = new Map<string, [string, string]>();
  if (typeof style === "string") {
    const scratch = document.createElement("span");
    scratch.style.cssText = style;
    for (const name of scratch.style) found.set(name, [scratch.style.getPropertyValue(name), scratch.style.getPropertyPriority(name)]);
  } else if (typeof style === "object" && style !== null) {
    for (const [name, value] of Object.entries(style)) {
      if (value !== null && value !== undefined) found.set(name, [String(value), ""]);
    }
  }
  return found;
}

/** The classes the button asks for: `class`, then each truthy `classList` entry. */
function classesOf(root: Props) {
  const listed = typeof root.classList === "object" && root.classList !== null
    ? Object.entries(root.classList).filter(([, on]) => on).map(([name]) => name)
    : [];
  return [typeof root.class === "string" ? root.class : "", ...listed].filter(Boolean).join(" ");
}

/**
 * Put the button's props on its child and keep them there while either side changes. The child wins an attribute
 * and a style declaration it sets itself. Classes read button, then child. A handler on both runs the child's first.
 * When the child stops being the button's root, it gets back what it had.
 *
 * The `on*` props are bound once, when the child mounts, for the keys the button has then. A handler's value is read
 * when the event fires, so a handler that changes still runs, but an `on*` key the button gains later is not bound.
 */
function attach(child: Target, root: Props) {
  const { ref } = root;
  if (isFunction(ref)) ref(child);
  for (const key of Object.keys(root)) {
    if (isEvent(key)) listen(child, key, root);
  }

  let own = child.getAttribute("class") ?? "";
  let written = own;
  let requested = "";
  function writeClass() {
    const current = child.getAttribute("class") ?? "";
    if (current !== written) own = current;
    written = [requested, own].filter(Boolean).join(" ");
    if (written === current) return;
    if (written) child.setAttribute("class", written);
    else child.removeAttribute("class");
  }
  const observer = new MutationObserver(writeClass);
  observer.observe(child, { attributes: true, attributeFilter: ["class"] });

  let attributes = new Map<string, string>();
  let styles = new Map<string, string>();
  /** Take back the attributes and declarations the button wrote, except those the child has changed since. */
  function release() {
    for (const [name, value] of attributes) {
      if (child.getAttribute(name) === value) child.removeAttribute(name);
    }
    attributes = new Map();
    for (const [name, value] of styles) {
      if (child.style.getPropertyValue(name) === value) child.style.removeProperty(name);
    }
    styles = new Map();
  }
  createRenderEffect(() => {
    requested = classesOf(root);
    writeClass();
    release();
    for (const key of Object.keys(root)) {
      const value = root[key];
      if (!isAttribute(key, value) || child.hasAttribute(key)) continue;
      attributes.set(key, String(value));
      child.setAttribute(key, String(value));
    }
    for (const [name, [value, priority]] of declarations(root.style, child.ownerDocument)) {
      if (child.style.getPropertyValue(name)) continue;
      styles.set(name, value);
      child.style.setProperty(name, value, priority);
    }
  });
  onCleanup(() => {
    observer.disconnect();
    release();
    const current = child.getAttribute("class") ?? "";
    if (current !== written) own = current;
    if (own) child.setAttribute("class", own);
    else child.removeAttribute("class");
  });
}

/**
 * Render the first element of a button's content as the button's own root, in place of the `<button>`.
 * It renders nothing when the content holds no element. It works on the client only: it needs a DOM element
 * to put the props on, so server rendering a button as a child renders nothing.
 *
 * @param content - Reads the button's children.
 * @param root - The props the button would have put on its `<button>`. A value is read where it is used, so it stays reactive.
 * @returns The child element, which follows the button's children when they change.
 */
export function slotRoot(content: () => JSX.Element, root: Props): JSX.Element {
  const resolved = children(content);
  const child = createMemo(() => firstElement(resolved()));
  return Show({
    keyed: true,
    get when() {
      return child();
    },
    children: (element: Target) => {
      attach(element, root);
      return element;
    },
  });
}
