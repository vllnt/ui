import type { Fixture } from "./contract.ts";
import { check, inspectRoot, measure } from "./expectations.ts";
import { comparePixels, sampleDotContrast } from "./pixels.ts";

type Mounted = {
  fixture: Fixture;
  region: HTMLElement;
  container: HTMLElement;
  root: HTMLElement;
};

const mounted = new Map<string, Mounted>();
const groups = new Map<string, HTMLElement>();
const clickContainers = new Map<HTMLElement, HTMLElement | undefined>();
const activity = {
  clicks: [] as Array<{ trusted: boolean; targetsRoot: boolean; defaultPrevented: boolean }>,
  keys: [] as Array<{ key: string; prevented: boolean }>,
};

function trackClick(event: MouseEvent) {
  const container = event.composedPath().find(
    (node): node is HTMLElement => node instanceof HTMLElement && clickContainers.has(node),
  );
  if (container) {
    activity.clicks.push({
      trusted: event.isTrusted,
      targetsRoot: event.target === clickContainers.get(container),
      defaultPrevented: event.defaultPrevented,
    });
  }
}

window.addEventListener("keydown", (event) => {
  activity.keys.push({ key: event.key, prevented: event.defaultPrevented });
});

function element(tag: string, container: HTMLElement, attributes: Record<string, string> = {}) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  container.append(node);
  return node;
}

function setTheme(theme: "light" | "dark", glass: "off" | "on") {
  document.documentElement.classList.toggle("dark", theme === "dark");
  document.documentElement.dataset.glass = glass;
}

async function settle() {
  const faces = await Promise.all([400, 500, 600].map((weight) =>
    document.fonts.load(`${weight} 14px "JetBrains Mono"`),
  ));
  check(faces.every((face) => face.length === 1 && face[0]?.status === "loaded"), "fonts",
    "Fixture requires the vendored JetBrains Mono faces.");
  await document.fonts.ready;
  await new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
  // Read the settled theme and interaction styles without overriding component CSS.
  for (const animation of document.getAnimations()) {
    if (Number.isFinite(animation.effect?.getComputedTiming().endTime)) animation.finish();
  }
}

function reference(entry: Mounted, text: string) {
  const id = entry.fixture.input.attrs?.["aria-describedby"];
  if (!id) return;
  const existing = entry.region.querySelector("[data-reference]");
  const node = existing ?? element("div", entry.region, { "data-reference": "" });
  node.id = id;
  node.textContent = text;
}

/** Adapters can return a span inside one layout-transparent, accessibility-inert host. */
function checkMount({ container, root, fixture }: Mounted) {
  const host = container.firstElementChild;
  check(host && container.children.length === 1, "mount", fixture.id);
  if (host === root) return;
  check(host.children.length === 1 && host.firstElementChild === root &&
    host.getBoundingClientRect().width === 0 && host.getBoundingClientRect().height === 0 &&
    getComputedStyle(host).display === "contents" && !host.hasAttribute("role") &&
    !host.hasAttribute("tabindex") &&
    host.getAttributeNames().every((name) => !name.startsWith("aria-") && !name.startsWith("on")) &&
    (host instanceof HTMLElement && host.tabIndex === -1),
  "inert-host", fixture.id);
}

const api = {
  setTheme,
  settle,
  sampleDotContrast,
  measure,
  comparePixels,
  activity,
  async mount(fixtures: Fixture[]) {
    const main = document.querySelector("main");
    check(main, "fixture", "Consumer lacks a main element.");
    main.addEventListener("click", trackClick);
    for (const fixture of fixtures) {
      let parent = main;
      if (fixture.group) {
        parent = groups.get(fixture.group.id) ??
          element("div", main, { "data-row": fixture.group.layout ?? "wrap" });
        groups.set(fixture.group.id, parent);
      }
      const region = element("section", parent, { "aria-label": fixture.id, "data-case": fixture.id });
      const layout = fixture.update ? element("div", region, { "data-controls": "" }) : region;
      if (fixture.update) {
        element("button", layout, { type: "button", "data-before": "" }).textContent = "Previous";
      }
      const line = fixture.sentence ? element("p", layout, { class: "text-sm" })
        : fixture.update ? element("div", layout) : layout;
      if (fixture.sentence) line.append(fixture.sentence[0]);
      const container = element("span", line, { "data-mount": "" });
      clickContainers.set(container, undefined);
      if (fixture.sentence) line.append(fixture.sentence[1]);
      if (fixture.update) {
        element("button", layout, { type: "button", "data-after": "" }).textContent = "Next";
      }
      const root = await window.rendererAdapter.mount(container, fixture.input);
      clickContainers.set(container, root);
      const entry = { fixture, region, container, root };
      mounted.set(fixture.id, entry);
      if (fixture.referenceText) reference(entry, fixture.referenceText);
    }
    await settle();
  },
  inspect() {
    return Array.from(mounted.values(), (entry) => {
      checkMount(entry);
      return {
        id: entry.fixture.id,
        ...inspectRoot(entry.root, entry.fixture),
        region: measure(entry.region),
      };
    });
  },
  async update(id: string) {
    const entry = mounted.get(id);
    check(entry?.fixture.update, "update", id);
    const { input, referenceText } = entry.fixture.update;
    const before = entry.root.querySelector("[data-badge-dot]");
    const next = await window.rendererAdapter.update(entry.container, input);
    check(next === entry.root && next.isConnected, "root-identity", id);
    check(before && !before.isConnected, "dot-removal", id);
    entry.fixture = { id, input, referenceText };
    reference(entry, referenceText);
    await settle();
    checkMount(entry);
    return inspectRoot(next, entry.fixture);
  },
  async unmount() {
    for (const { root, container, fixture } of mounted.values()) {
      await window.rendererAdapter.unmount(container);
      check(!root.isConnected && container.childNodes.length === 0, "teardown", fixture.id);
    }
    mounted.clear();
    clickContainers.clear();
    document.querySelector("main")?.removeEventListener("click", trackClick);
  },
  /** Exercise single faults against the same checks used for the normal run. */
  mutate(id: string, fault: "dot-aria" | "surface" | "tab-order") {
    const entry = mounted.get(id);
    check(entry, "fixture", id);
    const { root } = entry;
    switch (fault) {
      case "dot-aria": {
        const dot = root.querySelector("[data-badge-dot]");
        check(dot && dot.hasAttribute("aria-hidden"), "fixture", "Missing dot to mutate.");
        dot.removeAttribute("aria-hidden");
        break;
      }
      case "surface":
        check(root.classList.contains("bg-secondary"), "fixture", "Missing secondary surface to mutate.");
        root.classList.replace("bg-secondary", "bg-primary");
        root.classList.replace("text-secondary-foreground", "text-primary-foreground");
        break;
      case "tab-order":
        root.tabIndex = 0;
        break;
    }
  },
};

declare global {
  interface Window {
    rendererFixture: typeof api;
  }
}

window.rendererFixture = api;
