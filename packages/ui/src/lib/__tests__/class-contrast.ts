import colors from "tailwindcss/colors";

import { contrast } from "./contrast";
import {
  type Mode,
  oklchToRgb,
  type Palette,
  palette,
  token,
} from "./theme-colors";

/*
 * Test support, never shipped. Measures a rendered glyph, or a component's own
 * text, against the surface it sits on, from the classes the component emits. It resolves `bg-*` and
 * `text-*` classes to colours in a shipped theme and mode, blends `bg-<token>/10`
 * over the page background as browsers draw it, and reads a literal palette
 * class (`text-amber-600`) from Tailwind's own palette, so a regression to one
 * shows up as a failing ratio.
 */

/** Utilities that look like `text-*` but set size, alignment or wrapping. */
const NOT_A_COLOUR =
  /^(?:\[.+\]|\d?xl|base|lg|sm|xs|center|end|left|right|start|balance|pretty|wrap|nowrap|ellipsis|clip|justify)$/;

const SVG_VARIANTS: ReadonlySet<string> = new Set(["[&>svg]", "[&_svg]"]);

/** A colon that sits outside square brackets, such as the one in `dark:text-x`. */
const VARIANT_COLON = /:(?![^[]*\])/;

type Rgb = readonly number[];

type Paint = "inherit" | { alpha: number; rgb: Rgb };

type Context = { colors: Palette; mode: Mode };

type Query = {
  context: Context;
  target: "self" | "svg";
  utility: "bg" | "text";
};

function hexToRgb(hex: string): number[] {
  return [1, 3, 5].map((offset) =>
    Number.parseInt(hex.slice(offset, offset + 2), 16),
  );
}

/** A Tailwind palette entry such as `amber-600`, or `undefined`. */
function paletteColour(name: string): number[] | undefined {
  const [, family = "", shade = ""] = /^([a-z]+)-(\d{2,3})$/.exec(name) ?? [];
  const entry: unknown = Reflect.get(colors, family);
  const hex: unknown =
    typeof entry === "object" && entry !== null
      ? Reflect.get(entry, shade)
      : undefined;
  return typeof hex === "string" ? hexToRgb(hex) : undefined;
}

/** The colour a utility names, resolved in `context`, or `undefined` for a non-colour. */
function resolve(name: string, context: Context): Paint | undefined {
  const [, base = "", percent] = /^(.+?)(?:\/(\d+))?$/.exec(name) ?? [];
  const alpha = percent === undefined ? 1 : Number(percent) / 100;
  if (base === "current" || base === "inherit") return "inherit";
  if (base in context.colors) {
    return { alpha, rgb: oklchToRgb(token(context.colors, base)) };
  }
  const fromPalette = paletteColour(base);
  if (fromPalette) return { alpha, rgb: fromPalette };
  if (NOT_A_COLOUR.test(base)) return undefined;
  throw new Error(`Cannot resolve the colour class "${name}"`);
}

/**
 * The last `bg-*` or `text-*` class of `element` that is in force in the mode.
 * The `svg` target picks classes aimed at the element's SVG children
 * (`[&_svg]:`). The `self` target picks plain classes, and `dark:` ones in dark
 * mode.
 */
function activeColour(
  element: Element,
  { context, target, utility }: Query,
): Paint | undefined {
  const found = (element.getAttribute("class") ?? "")
    .split(/\s+/)
    .map((name) => name.split(VARIANT_COLON))
    .filter((parts) => {
      const variants = parts.slice(0, -1);
      if (variants.includes("dark") && context.mode === "light") return false;
      const rest = variants.filter((variant) => variant !== "dark");
      return target === "self"
        ? rest.length === 0
        : rest.length === 1 && SVG_VARIANTS.has(rest[0] ?? "");
    })
    .map((parts) => parts.at(-1) ?? "")
    .filter((name) => name.startsWith(`${utility}-`))
    .map((name) => resolve(name.slice(utility.length + 1), context))
    .filter((paint) => paint !== undefined);
  return found.at(-1);
}

function over(backdrop: Rgb, paint: Exclude<Paint, "inherit">): number[] {
  return backdrop.map(
    (channel, index) =>
      channel * (1 - paint.alpha) + (paint.rgb[index] ?? 0) * paint.alpha,
  );
}

/** The colour the pill or bar paints over the page background. */
function surfaceOf(root: Element, context: Context): Rgb {
  const page = oklchToRgb(token(context.colors, "background"));
  const fill = activeColour(root, { context, target: "self", utility: "bg" });
  return fill && fill !== "inherit" ? over(page, fill) : page;
}

/** `icon` and its ancestors up to `root`, nearest first. */
function pathToRoot(icon: Element, root: Element): Element[] {
  return icon === root || !icon.parentElement
    ? [icon]
    : [icon, ...pathToRoot(icon.parentElement, root)];
}

/** The glyph colour: an SVG-targeted class on the root, else the nearest text colour. */
function inkOf(
  icon: Element,
  root: Element,
  context: Context,
): Exclude<Paint, "inherit"> {
  const targeted = activeColour(root, {
    context,
    target: "svg",
    utility: "text",
  });
  if (targeted && targeted !== "inherit") return targeted;
  const own = pathToRoot(icon, root)
    .map((element) =>
      activeColour(element, { context, target: "self", utility: "text" }),
    )
    .find((paint) => paint !== undefined && paint !== "inherit");
  if (!own) throw new Error("The icon has no text colour");
  return own;
}

/**
 * The contrast of the text a pill or bar draws over its own fill: the last
 * `text-*` class of `root` in force in the mode, over the same blended fill an
 * icon sits on.
 *
 * @param root - The pill or bar that paints the fill and sets the text colour.
 * @param mode - `light` or `dark`.
 * @param theme - A shipped theme name, `default` unless a test says otherwise.
 * @returns The WCAG contrast ratio of the text over the fill.
 */
export function textContrast(
  root: Element,
  mode: Mode,
  theme = "default",
): number {
  const context = { colors: palette(theme, mode), mode };
  const surface = surfaceOf(root, context);
  const ink = activeColour(root, { context, target: "self", utility: "text" });
  if (!ink || ink === "inherit") {
    throw new Error("The element sets no text colour of its own");
  }
  return contrast(over(surface, ink), surface);
}

/**
 * The contrast of a rendered glyph over the pill or bar that holds it.
 *
 * @param elements - The `root` pill or bar that paints the fill, and the `icon` wrapper inside it.
 * @param mode - `light` or `dark`.
 * @param theme - A shipped theme name, `default` unless a test says otherwise.
 * @returns The WCAG contrast ratio of the glyph over the fill.
 */
export function iconContrast(
  elements: { icon: Element; root: Element },
  mode: Mode,
  theme = "default",
): number {
  const context = { colors: palette(theme, mode), mode };
  const surface = surfaceOf(elements.root, context);
  const ink = inkOf(elements.icon, elements.root, context);
  return contrast(over(surface, ink), surface);
}
