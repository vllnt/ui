import type { BadgeInput, Fixture } from "./contract.ts";

const surfaces = {
  default: ["bg-primary", "text-primary-foreground"],
  destructive: ["bg-destructive", "text-destructive-foreground"],
  outline: ["text-foreground"],
  secondary: ["bg-secondary", "text-secondary-foreground"],
  soft: ["bg-muted", "text-foreground"],
  tint: ["bg-destructive/10", "text-foreground"],
};

const surfaceTokens = new Set(Object.values(surfaces).flat());

const dotColors: Readonly<Record<string, string | undefined>> = {
  danger: "text-destructive",
  "danger-tint": "text-destructive",
  info: "text-info",
  neutral: "text-muted-foreground",
  primary: "text-primary",
  success: "text-success",
  warning: "text-warning",
};

const dotBase = ["size-1.5", "shrink-0", "rounded-full", "bg-current"];

// #1262: these two dots resolve to the same fill as their Badge, so their pixels have 1:1 contrast.
const sharedDotFills: Readonly<Record<string, { light: string; dark: string } | undefined>> = {
  "matrix/primary/default/dot": { light: "oklch(0 0 0)", dark: "oklch(1 0 0)" },
  "matrix/danger/destructive/dot": {
    light: "oklch(0.55 0.2078 25.326)",
    dark: "oklch(0.7 0.18 25.721)",
  },
};

const metrics = {
  default: ["12px", "16px"],
  header: ["14px", "20px"],
  inline: ["10px", "16px"],
  sm: ["11px", "18px"],
};

export function check(condition: unknown, gate: string, detail: string): asserts condition {
  if (!condition) throw new Error(`[${gate}] ${detail}`);
}

function expectedSurface({ tone, variant, className }: BadgeInput) {
  if (className) return surfaces.secondary;
  if (tone === "solid") return surfaces.default;
  if (tone === "danger-solid") return surfaces.destructive;
  if (tone === "danger-tint") return surfaces.tint;
  return surfaces[variant ?? (tone ? "secondary" : "default")];
}

function attributes(element: Element) {
  const names = element.getAttributeNames().sort();
  return Object.fromEntries(names.map((name) => [name, element.getAttribute(name) ?? ""]));
}

function contentNodes(element: Element) {
  return Array.from(element.childNodes).filter((node) => node.nodeType !== Node.COMMENT_NODE);
}

export function inspectRoot(root: HTMLElement, fixture: Fixture, theme: "light" | "dark") {
  const { id, input, expect } = fixture;
  check(root.isConnected && root.localName === "span", "root", id);
  const { class: className, ...attrs } = attributes(root);
  const expectedAttrs = input.attrs ?? {};
  check(JSON.stringify(attrs) === JSON.stringify(
    Object.fromEntries(Object.keys(expectedAttrs).sort().map((name) => [name, expectedAttrs[name]])),
  ), "attrs", `${id} ${JSON.stringify(attrs)}`);
  const references = ["aria-labelledby", "aria-describedby"].flatMap((attribute) =>
    (root.getAttribute(attribute) ?? "").split(/\s+/).filter(Boolean).map((id) => {
      const node = document.getElementById(id);
      check(node?.isConnected && node.textContent === fixture.referenceText, "aria-reference", id);
      return { id, text: node.textContent };
    }),
  );

  const tokens = className?.trim().split(/\s+/) ?? [];
  const expected = expectedSurface(input);
  const surfacesOnRoot = tokens.filter((token) => surfaceTokens.has(token));
  check(
    expected.length === surfacesOnRoot.length && expected.every((token) => surfacesOnRoot.includes(token)),
    "surface", `${id} expected ${expected.join(" ")}; got ${surfacesOnRoot.join(" ")}`,
  );
  for (const token of expect?.classes ?? []) {
    check(tokens.includes(token), "authored-class", `${id} lacks ${token}`);
  }
  for (const token of expect?.withoutClasses ?? []) {
    check(!tokens.includes(token), "authored-class", `${id} includes ${token}`);
  }
  for (const selector of expect?.contains ?? []) {
    check(root.querySelector(selector), "authored-child", `${id} lacks ${selector}`);
  }
  for (const selector of expect?.withoutSelectors ?? []) {
    check(!root.querySelector(selector), "authored-child", `${id} includes ${selector}`);
  }
  if (input.className) {
    check(tokens.includes("px-4") && !tokens.includes("px-2.5") &&
      tokens.includes("border-foreground") && !tokens.includes("border-destructive/30"),
    "caller-classes", id);
  }
  if (input.border) {
    check(tokens.includes(input.border === "strong" ? "border-foreground" : "border-transparent"),
      "border", id);
  }

  const nodes = contentNodes(root);
  const dot = root.firstElementChild;
  if (input.dot) {
    const tone = input.tone;
    const color = tone && dotColors[tone];
    check(dot?.localName === "span" && nodes[0] === dot && nodes.length === 2 &&
      dot.getAttribute("data-badge-dot") === "" && contentNodes(dot).length === 0, "dot-markup", id);
    check(dot.getAttribute("aria-hidden") === "true" &&
      dot.getAttributeNames().sort().join(" ") === "aria-hidden class data-badge-dot", "dot-aria", id);
    const expectedDot = color ? [...dotBase, color] : dotBase;
    check([...dot.classList].join(" ") === expectedDot.join(" "), "dot-color", id);
    const { width, height } = dot.getBoundingClientRect();
    check(width === 6 && height === 6, "dot-visibility", `${id} got ${width}×${height}`);
  } else {
    check(nodes.length === 1 && !dot, "dot-removal", id);
  }
  const label = nodes.at(-1);
  check(label?.nodeType === Node.TEXT_NODE && root.textContent === input.children,
    "text", id);
  const labelRange = document.createRange();
  labelRange.selectNodeContents(label);
  const labelBox = labelRange.getBoundingClientRect();
  check(labelBox.width > 0 && labelBox.height > 0, "text-visibility", id);

  const computed = getComputedStyle(root);
  const [fontSize, lineHeight] = metrics[input.size ?? "default"];
  check(computed.display === "inline-flex" && computed.fontSize === fontSize &&
    computed.lineHeight === lineHeight && computed.fontFamily.includes("JetBrains Mono"),
    "typography", `${id} got ${computed.display}, ${computed.fontSize}/${computed.lineHeight}, ${computed.fontFamily}`);
  const box = root.getBoundingClientRect();
  check(box.width > 0 && box.height > 0 && computed.visibility === "visible", "visibility", id);
  const sharedDotFill = dot ? sharedDotFills[id]?.[theme] : undefined;
  if (dot && sharedDotFill) {
    const fill = getComputedStyle(dot).backgroundColor;
    check(fill === sharedDotFill && computed.backgroundColor === sharedDotFill, "dot-contrast",
      `${id} (${theme}) expected ${sharedDotFill}, got ${fill} on ${computed.backgroundColor}`);
  }

  return {
    tag: root.localName,
    tokens,
    attrs,
    references,
    children: nodes.map((node) => node instanceof Element
      ? { tag: node.localName, attrs: attributes(node), text: node.textContent }
      : node.textContent),
    root: measure(root),
    dot: dot && measure(dot),
    sharedDotFill,
    contrast: inspectLabelContrast(root, computed.color, id),
  };
}

const cssProperties = [
  "display", "line-height", "color", "background-color", "border", "border-radius",
  "font-family", "font-size", "font-weight", "font-style", "letter-spacing",
  "padding", "gap", "white-space", "overflow", "visibility",
  "--background", "--foreground", "--secondary", "--secondary-foreground",
  "--primary", "--primary-foreground", "--muted", "--destructive", "--destructive-foreground",
  "--border", "--radius", "--ring", "--font-sans", "--blur-glass-default", "--material-glass-tint-top",
];

export function measure(element: Element) {
  const style = getComputedStyle(element);
  const { x, y, width, height } = element.getBoundingClientRect();
  return {
    box: { x: x + scrollX, y: y + scrollY, width, height },
    css: cssProperties.map((property) => style.getPropertyValue(property).trim()),
    scroll: [element.scrollWidth, element.scrollHeight, element.clientWidth, element.clientHeight],
  };
}

function luminance(channels: ArrayLike<number>) {
  const linear = (byte: number) => {
    const value = byte / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(channels[0] ?? 0) + 0.7152 * linear(channels[1] ?? 0) + 0.0722 * linear(channels[2] ?? 0);
}

/** Composite the resolved CSS fills in their document order, including translucent Badge fills. */
function inspectLabelContrast(root: HTMLElement, color: string, id: string) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  check(context, "contrast", "Could not initialize sRGB canvas.");
  const ancestors: Element[] = [];
  for (let node: Element | null = root; node; node = node.parentElement) {
    ancestors.unshift(node);
  }
  for (const node of ancestors) {
    const style = getComputedStyle(node);
    check(style.backgroundImage === "none" && style.opacity === "1", "contrast",
      "Fixture contrast requires solid or alpha color fills.");
    context.fillStyle = style.backgroundColor;
    context.fillRect(0, 0, 1, 1);
  }
  const background = context.getImageData(0, 0, 1, 1);
  check(background.data[3] === 255, "contrast", "Fixture needs an opaque page backdrop.");
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const surface = luminance(background.data);
  const foreground = luminance(context.getImageData(0, 0, 1, 1).data);
  const ratio = (Math.max(surface, foreground) + 0.05) / (Math.min(surface, foreground) + 0.05);
  check(ratio >= 4.5, "contrast", `${id} ${ratio.toFixed(2)}:1`);
  return ratio;
}
