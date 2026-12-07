import { createElement } from "react";

import { render, screen } from "@testing-library/react";
import postcss, { type Root } from "postcss";
import tailwindcss from "tailwindcss";

import { FloatingToolbar } from "../components/atoms/floating-toolbar/floating-toolbar";
import { Terminal } from "../components/organisms/terminal/terminal";
import preset from "../tailwind-preset";

import {
  blend,
  contrast,
  flatStack,
  type GlassTint,
  gradientStack,
  type Rgb,
  type Rgba,
  shippedStacks,
  SPECULAR_BREAK,
  SPECULAR_END,
  SPECULAR_START,
  type Stack,
  worst,
  worstOver,
} from "./__tests__/contrast";
import {
  glassPalette,
  type Mode,
  oklchToRgb,
  type Palette,
  palette,
  PRODUCT_THEMES,
  readTheme,
  token,
} from "./__tests__/theme-colors";
import { THEME_PRESETS } from "./theme-presets";

/*
 * WCAG 2.2 AA on the glass material, from the shipped theme CSS (the
 * `data-glass="on"` scope: the base theme is solid), by the method
 * of the glass-default r8 recipe (`__tests__/contrast.ts`, which the
 * Storybook gate shares), with each alpha taken as its stored byte over 255.
 * Text needs 4.5:1 (WCAG 1.4.3), a control
 * boundary 3:1 (WCAG 1.4.11). The hairline edge is decorative and not tested.
 *
 * Two stacks per class, and a part has to pass both:
 * - gradient: the tint drawn top to bottom (colour and alpha interpolated
 *   separately) with the white specular sheen over it, as the CSS draws it.
 * - flat: the tint at its top stop, with the sheen scaled by sheen-opacity, as
 *   the Penpot libraries draw it (a token cannot bind a gradient there).
 */

type Tint = { readonly bottom: string; readonly top: string };

const TEXT_MINIMUM = 4.5;
const BOUNDARY_MINIMUM = 3;

/** The recipe's gradient stack uses these specular stops per tone, the dark ones as in the recipe scripts. */
const RECIPE_SPECULAR: Readonly<Record<Mode, readonly [number, number]>> = {
  dark: [0.12, 0.03],
  light: [SPECULAR_START, SPECULAR_END],
};

const RECIPE_SHEEN: Readonly<Record<Mode, number>> = { dark: 0.17, light: 1 };

const MODES: readonly Mode[] = ["light", "dark"];

const DEFAULT_THEME = "default";

const THEME_NAMES = [
  ...THEME_PRESETS.map(({ name }) => name),
  ...PRODUCT_THEMES,
];

/** `#RRGGBBAA` as 8-bit channels and an alpha between 0 and 1. */
function hexAlpha(value: string): { alpha: number; rgb: number[] } {
  const match = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})([\da-f]{2})?$/i.exec(
    value,
  );
  if (!match) throw new Error(`Not a #RRGGBB[AA] colour: ${value}`);
  const [red = "", green = "", blue = "", alpha = "ff"] = match.slice(1);
  return {
    alpha: Number.parseInt(alpha, 16) / 255,
    rgb: [red, green, blue].map((channel) => Number.parseInt(channel, 16)),
  };
}

/** A `#RRGGBB[AA]` tint pair as channels. */
function parseTint(tint: Tint): GlassTint {
  return { bottom: hexAlpha(tint.bottom), top: hexAlpha(tint.top) };
}

/** The two stacks of the recipe scripts. */
function recipeStacks(tone: Mode, tint: GlassTint): readonly Stack[] {
  return [
    gradientStack(tint, RECIPE_SPECULAR[tone]),
    flatStack(tint, RECIPE_SHEEN[tone]),
  ];
}

/** The Kbd glass chip: a 9 % ink wash over the glass, with 75 % ink text on it. */
const CHIP_WASH = 0.09;
const CHIP_TEXT = 0.75;

/** Lowest contrast of the Kbd glass chip text over every stack, backdrop and step. */
function worstChip(stacks: readonly Stack[], ink: Rgb): number {
  return worstOver(stacks, (background) => {
    const wash = blend(background, ink, CHIP_WASH);
    return contrast(blend(wash, ink, CHIP_TEXT), wash);
  });
}

type Surface = {
  readonly default: GlassTint;
  readonly dense: GlassTint;
  sheen: number;
};

function surface(colors: Palette): Surface {
  return {
    default: parseTint({
      bottom: token(colors, "material-glass-tint-bottom"),
      top: token(colors, "material-glass-tint-top"),
    }),
    dense: parseTint({
      bottom: token(colors, "material-glass-tint-dense-bottom"),
      top: token(colors, "material-glass-tint-dense-top"),
    }),
    sheen: Number(token(colors, "material-glass-sheen-opacity")),
  };
}

function role(colors: Palette, name: string): number[] {
  return oklchToRgb(token(colors, name));
}

type TerminalStyles = {
  comment: DOMTokenList;
  css: Root;
  fill: DOMTokenList;
  output: DOMTokenList;
};

async function terminalStyles(): Promise<TerminalStyles> {
  const { container } = render(
    createElement(Terminal, {
      lines: [
        { content: "Install dependencies", type: "comment" },
        { content: "Dependencies installed", type: "output" },
      ],
    }),
  );
  const terminal = container.firstElementChild;
  if (!terminal) throw new Error("Missing Terminal surface");

  const result = await postcss([
    tailwindcss({
      ...preset,
      content: [{ extension: "html", raw: terminal.outerHTML }],
    }),
  ]).process("@tailwind utilities;", { from: undefined });

  return {
    comment: screen.getByText("# Install dependencies").classList,
    css: result.root,
    fill: terminal.classList,
    output: screen.getByText("Dependencies installed").classList,
  };
}

function terminalUtilityDeclarations(css: Root, utility: string) {
  const selector = `.${CSS.escape(utility)}${
    utility.startsWith("dark:") ? ":is(.dark *)" : ""
  }`;
  const declarations = new Map<string, string>();
  css.walkRules(selector, (rule) => {
    rule.walkDecls(({ prop, value }) => {
      declarations.set(prop, value);
    });
  });
  return declarations;
}

function terminalColorDeclarations(
  css: Root,
  utilities: string[],
  property: "background-color" | "color",
) {
  const matches = utilities.flatMap((utility) => {
    const declarations = terminalUtilityDeclarations(css, utility);
    if (declarations.size === 0) {
      throw new Error(`Tailwind emits no ${property} for ${utility}`);
    }
    return declarations.has(property) ? [{ declarations, utility }] : [];
  });
  if (matches.length > 1) {
    const names = matches.map(({ utility }) => utility).join(", ");
    throw new Error(`Competing Terminal ${property} classes: ${names}`);
  }
  return matches[0]?.declarations;
}

function terminalColor(
  classes: DOMTokenList,
  property: "background-color" | "color",
  { colors, css, mode }: { colors: Palette; css: Root; mode: Mode },
): Rgba {
  const prefix = property === "color" ? "text-" : "bg-";
  const variants = [...classes];
  // The dark variant overrides the base rule. Two color utilities in the
  // same group would make the measured color depend on CSS rule order.
  const dark =
    mode === "dark"
      ? terminalColorDeclarations(
          css,
          variants.filter((utility) => utility.startsWith(`dark:${prefix}`)),
          property,
        )
      : undefined;
  const declarations =
    dark ??
    terminalColorDeclarations(
      css,
      variants.filter((utility) => utility.startsWith(prefix)),
      property,
    );
  const value = declarations?.get(property);
  if (!value) throw new Error(`Missing Terminal ${property} class`);

  const resolved = value.replaceAll(
    /var\((--tw-[\w-]+)(?:,\s*([\d.]+))?\)/g,
    (match, name: string, fallback?: string) =>
      declarations?.get(name) ?? fallback ?? match,
  );
  const [, tokenName, tokenAlpha] =
    /^oklch\(var\(--([\w-]+)\) \/ ([\d.]+)\)$/.exec(resolved) ?? [];
  if (tokenName) {
    return { alpha: Number(tokenAlpha), rgb: role(colors, tokenName) };
  }
  const [, channels, rgbAlpha] =
    /^rgb\(([\d ]+) \/ ([\d.]+)\)$/.exec(resolved) ?? [];
  if (channels) {
    return { alpha: Number(rgbAlpha), rgb: channels.split(" ").map(Number) };
  }
  throw new Error(`Unsupported Terminal ${property}: ${value}`);
}

function textContrast(background: Rgb, ink: Rgba): number {
  return contrast(blend(background, ink.rgb, ink.alpha), background);
}

describe("Terminal comments", () => {
  let styles: TerminalStyles;
  beforeAll(async () => {
    styles = await terminalStyles();
  });

  it.each(
    THEME_NAMES.flatMap((theme) =>
      MODES.flatMap((mode) =>
        (["glass", "solid"] as const).map((material) => ({
          material,
          mode,
          theme,
        })),
      ),
    ),
  )(
    "keep 4.5:1 and stay below output in $theme ($mode, $material)",
    ({ material, mode, theme }) => {
      const colors =
        material === "glass" ? glassPalette(theme, mode) : palette(theme, mode);
      const context = { colors, css: styles.css, mode };
      const comment = terminalColor(styles.comment, "color", context);
      const output = terminalColor(styles.output, "color", context);
      const fill = terminalColor(styles.fill, "background-color", context);
      const glass = material === "glass" ? surface(colors) : undefined;
      const underlay = glass
        ? [glass.default, glass.dense].flatMap((tint) =>
            shippedStacks(tint, glass.sheen),
          )
        : [() => role(colors, "background")];

      // The Terminal fill is opaque, including inside a glass surface.
      const backgrounds = underlay.map(
        (stack): Stack =>
          (backdrop, step) =>
            blend(stack(backdrop, step), fill.rgb, fill.alpha),
      );
      const ratio = worstOver(backgrounds, (background) =>
        textContrast(background, comment),
      );
      const gap = worstOver(
        backgrounds,
        (background) =>
          textContrast(background, output) - textContrast(background, comment),
      );
      expect(ratio, `${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(
        TEXT_MINIMUM,
      );
      expect(gap, "Output contrast minus comment contrast").toBeGreaterThan(0);
    },
  );
});

function destructiveHoverAlpha(): number {
  render(
    createElement(FloatingToolbar, {
      actions: [
        {
          id: "delete",
          label: "Delete",
          onActivate: vi.fn(),
          variant: "destructive",
        },
      ],
      x: 0,
      y: 0,
    }),
  );
  const classes = screen.getByRole("button", { name: "Delete" }).className;
  const dark = /(?:^|\s)dark:hover:bg-red-500\/(\d+)(?:\s|$)/.exec(classes);
  const hover = /(?:^|\s)hover:bg-red-500\/(\d+)(?:\s|$)/.exec(classes);
  const opacity = dark?.[1] ?? hover?.[1];
  expect(opacity).toBeDefined();
  return Number(opacity) / 100;
}

describe("FloatingToolbar destructive hover", () => {
  const red500: Rgb = [239, 68, 68];
  const red300: Rgb = [252, 165, 165];

  it("keeps dark-glass hover at 4.5:1 with a distinct fill from rest", () => {
    const { dense, sheen } = surface(glassPalette(DEFAULT_THEME, "dark"));
    const alpha = destructiveHoverAlpha();
    const ratio = worst(
      shippedStacks(dense, sheen).map(
        (stack): Stack =>
          (backdrop, step) =>
            blend(stack(backdrop, step), red500, alpha),
      ),
      red300,
    );
    expect(ratio).toBeGreaterThanOrEqual(TEXT_MINIMUM);
    expect(ratio).toBeCloseTo(4.72, 2);
    expect(Math.abs(alpha - 0.1)).toBeGreaterThanOrEqual(0.05);
  });

  it("improves solid-dark hover contrast over the former 20% fill", () => {
    const background = role(palette(DEFAULT_THEME, "dark"), "card");
    const ratio = contrast(
      red300,
      blend(background, red500, destructiveHoverAlpha()),
    );
    expect(ratio).toBeGreaterThanOrEqual(
      contrast(red300, blend(background, red500, 0.2)),
    );
    expect(ratio).toBeGreaterThanOrEqual(TEXT_MINIMUM);
    expect(ratio).toBeCloseTo(10.72, 2);
  });
});

describe("the recipe's AA method, with the recipe's foreground", () => {
  /*
   * The recipe's own foreground (near black, near white). The shipped foreground
   * is pure black and pure white since the flat workbench default (issue #768),
   * so these fixtures calibrate the method against the recipe's published
   * numbers; a check further down requires the shipped foreground to reach 4.5:1.
   */
  const foreground: Record<Mode, Rgb> = {
    dark: [250, 250, 250],
    light: [10, 10, 10],
  };

  const shippedForeground: Record<Mode, Rgb> = {
    dark: [255, 255, 255],
    light: [0, 0, 0],
  };

  it.each(MODES)("reads the %s foreground token as pure ink", (mode) => {
    expect(role(palette("default", mode), "foreground")).toEqual(
      shippedForeground[mode],
    );
  });

  type Fixture = {
    expected: number;
    mode: Mode;
    name: string;
    tint: Tint;
  };

  const fixtures: readonly Fixture[] = [
    {
      expected: 6.14,
      mode: "light",
      name: "light default",
      tint: { bottom: "#FFFFFF80", top: "#FFFFFFA3" },
    },
    {
      expected: 14.29,
      mode: "light",
      name: "light dense",
      tint: { bottom: "#FFFFFFD6", top: "#FFFFFFE6" },
    },
    {
      expected: 8.79,
      mode: "dark",
      name: "dark dense",
      tint: { bottom: "#121212D1", top: "#121212E0" },
    },
    {
      expected: 4.34,
      mode: "dark",
      name: "dark default at the first recipe draft values",
      tint: { bottom: "#14141499", top: "#1C1C1CAF" },
    },
    {
      expected: 4.51,
      mode: "dark",
      name: "dark default raised for AA",
      tint: { bottom: "#1414149C", top: "#1C1C1CB2" },
    },
    {
      expected: 3.39,
      mode: "dark",
      name: "dark default at the prototype 62% to 52%",
      tint: { bottom: "#14141485", top: "#1C1C1C9E" },
    },
  ];

  it.each(fixtures)("$name measures $expected:1 worst", (fixture) => {
    expect(
      worst(
        recipeStacks(fixture.mode, parseTint(fixture.tint)),
        foreground[fixture.mode],
      ),
    ).toBeCloseTo(fixture.expected, 2);
  });

  it("fails the first recipe draft's dark default tint and passes the settled one", () => {
    const recipe = worst(
      recipeStacks(
        "dark",
        parseTint({ bottom: "#14141499", top: "#1C1C1CAF" }),
      ),
      foreground.dark,
    );
    const raised = worst(
      recipeStacks(
        "dark",
        parseTint({ bottom: "#1414149C", top: "#1C1C1CB2" }),
      ),
      foreground.dark,
    );
    expect(recipe).toBeLessThan(TEXT_MINIMUM);
    expect(raised).toBeGreaterThanOrEqual(TEXT_MINIMUM);
  });
});

describe("the shipped specular sheen", () => {
  it("draws the recipe's stops in styles.css", () => {
    const css = readTheme("../styles.css");
    expect(css).toContain(
      `rgb(255 255 255 / calc(${SPECULAR_START} * var(--material-glass-sheen-opacity))) 0%`,
    );
    expect(css).toContain(`rgb(255 255 255 / 0) ${SPECULAR_BREAK * 100}%`);
    expect(css).toContain(
      `rgb(255 255 255 / calc(${SPECULAR_END} * var(--material-glass-sheen-opacity))) 100%`,
    );
  });
});

describe("the default tint of a theme preset", () => {
  it("is the dense tint, for every theme but the default and the product themes", () => {
    const css = readTheme("../styles.css");
    const selector = /html\[data-theme]:not\(([^)]*)\)\s*:is\(/.exec(css)?.[1];
    expect(selector).toBeDefined();
    const excluded = [...(selector ?? "").matchAll(/\[data-theme="([\w-]+)"]/g)]
      .map(([, name]) => name)
      .sort();
    expect(excluded).toEqual([DEFAULT_THEME, ...PRODUCT_THEMES].sort());
  });
});

describe.each(
  THEME_NAMES.flatMap((name) =>
    MODES.map((mode): [string, Mode] => [name, mode]),
  ),
)("%s theme (%s): text on glass", (theme, mode) => {
  const colors = glassPalette(theme, mode);
  const { default: ownDefault, dense, sheen } = surface(colors);
  const standard = [DEFAULT_THEME, ...PRODUCT_THEMES].includes(theme)
    ? ownDefault
    : dense;
  const foreground = role(colors, "foreground");
  const both = (tint: GlassTint): readonly Stack[] => [
    ...recipeStacks(mode, tint),
    ...shippedStacks(tint, sheen),
  ];

  it("keeps foreground at 4.5:1 on the default tint", () => {
    expect(worst(both(standard), foreground)).toBeGreaterThanOrEqual(
      TEXT_MINIMUM,
    );
  });

  it("keeps foreground at 4.5:1 on the dense tint", () => {
    expect(worst(both(dense), foreground)).toBeGreaterThanOrEqual(TEXT_MINIMUM);
  });

  it("keeps the glass muted-foreground at 4.5:1 on the dense tint", () => {
    expect(
      worst(both(dense), role(colors, "color-glass-muted-foreground")),
    ).toBeGreaterThanOrEqual(TEXT_MINIMUM);
  });

  it("keeps the glass input boundary at 3:1 on the dense tint", () => {
    expect(
      worst(both(dense), role(colors, "color-glass-input")),
    ).toBeGreaterThanOrEqual(BOUNDARY_MINIMUM);
  });
});

describe.each(
  [DEFAULT_THEME, ...PRODUCT_THEMES].flatMap((name) =>
    MODES.map((mode): [string, Mode] => [name, mode]),
  ),
)("%s theme (%s): the Kbd glass chip", (theme, mode) => {
  const colors = glassPalette(theme, mode);
  const { dense, sheen } = surface(colors);

  it("keeps its 75 % ink text over the 9 % ink wash at 4.5:1 on the dense tint", () => {
    expect(
      worstChip(
        [...recipeStacks(mode, dense), ...shippedStacks(dense, sheen)],
        role(colors, "foreground"),
      ),
    ).toBeGreaterThanOrEqual(TEXT_MINIMUM);
  });
});

describe("why the Kbd glass chip sits on the dense tint", () => {
  it.each(MODES)(
    "fails the chip text on the default tint in %s mode",
    (mode) => {
      const colors = glassPalette("default", mode);
      const { default: standard, sheen } = surface(colors);
      expect(
        worstChip(shippedStacks(standard, sheen), role(colors, "foreground")),
      ).toBeLessThan(TEXT_MINIMUM);
    },
  );
});

describe("why glass has a dense tint and its own muted and input colours", () => {
  it.each(MODES)(
    "fails the glass muted-foreground on the default tint in %s mode",
    (mode) => {
      const colors = glassPalette("default", mode);
      const { default: standard, sheen } = surface(colors);
      expect(
        worst(
          shippedStacks(standard, sheen),
          role(colors, "color-glass-muted-foreground"),
        ),
      ).toBeLessThan(TEXT_MINIMUM);
    },
  );

  it("fails the plain dark muted-foreground on the dense tint", () => {
    const colors = glassPalette("default", "dark");
    const { dense, sheen } = surface(colors);
    expect(
      worst(shippedStacks(dense, sheen), role(colors, "muted-foreground")),
    ).toBeLessThan(TEXT_MINIMUM);
  });

  it("fails the plain light muted-foreground on the default tint", () => {
    const colors = glassPalette("default", "light");
    const { default: standard, sheen } = surface(colors);
    expect(
      worst(shippedStacks(standard, sheen), role(colors, "muted-foreground")),
    ).toBeLessThan(TEXT_MINIMUM);
  });
});
