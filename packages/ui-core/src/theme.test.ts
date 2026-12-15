import {
  componentContracts,
  createNativeTheme,
  darkTheme,
  designTokens,
  lightTheme,
  type NativeTheme,
  nativeTokens,
  productThemes,
  type SemanticColorName,
  tamaguiThemes,
  tamaguiTokens,
} from "./index";

function hexChannels(hex: string): number[] {
  return [1, 3, 5].map((offset) =>
    Number.parseInt(hex.slice(offset, offset + 2), 16),
  );
}

function relativeLuminance(hex: string): number {
  const channels = hexChannels(hex)
    .map((channel) => channel / 255)
    .map((channel) =>
      channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
    );
  const red = channels[0] ?? 0;
  const green = channels[1] ?? 0;
  const blue = channels[2] ?? 0;
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastRatio(first: string, second: string): number {
  const light = Math.max(relativeLuminance(first), relativeLuminance(second));
  const dark = Math.min(relativeLuminance(first), relativeLuminance(second));
  return (light + 0.05) / (dark + 0.05);
}

/** `color` at `alpha` over `surface`, blended per sRGB channel like a renderer. */
function tint(color: string, alpha: number, surface: string): string {
  const over = hexChannels(surface);
  return `#${hexChannels(color)
    .map((channel, index) =>
      Math.round(channel * alpha + (over[index] ?? 0) * (1 - alpha))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

type ColorPair = readonly [SemanticColorName, SemanticColorName];

const STATUS_ON_COLOR = {
  destructive: "destructiveForeground",
  info: "infoForeground",
  success: "successForeground",
  warning: "warningForeground",
} as const satisfies Record<string, SemanticColorName>;

type StatusRole = keyof typeof STATUS_ON_COLOR;

const STATUS_ROLES: readonly StatusRole[] = [
  "destructive",
  "info",
  "success",
  "warning",
];

const STATUS_SURFACES = [
  "background",
  "card",
  "popover",
  "muted",
] as const satisfies readonly SemanticColorName[];

/** Contrast contract from DESIGN.md §3: text pairs need 4.5:1 (WCAG 1.4.3). */
const TEXT_PAIRS: readonly ColorPair[] = [
  ["foreground", "background"],
  ["cardForeground", "card"],
  ["popoverForeground", "popover"],
  ["primaryForeground", "primary"],
  ["secondaryForeground", "secondary"],
  ["accentForeground", "accent"],
  ["mutedForeground", "background"],
  ["mutedForeground", "card"],
  ["mutedForeground", "popover"],
  ["mutedForeground", "muted"],
  ["foreground", "diffAdded"],
  ["foreground", "diffRemoved"],
  ...STATUS_ROLES.flatMap((role): ColorPair[] => [
    [STATUS_ON_COLOR[role], role],
    ...STATUS_SURFACES.map((surface): ColorPair => [role, surface]),
  ]),
];

/** Control boundaries and the focus ring need 3:1 (WCAG 1.4.11). */
const BOUNDARY_PAIRS: readonly ColorPair[] = [
  ["input", "background"],
  ["input", "card"],
  ["input", "popover"],
  ["ring", "background"],
];

function contrastFailures(
  colors: NativeTheme["colors"],
  pairs: readonly ColorPair[],
  minimum: number,
): string[] {
  return pairs
    .map(([foreground, surface]) => ({
      ratio: contrastRatio(colors[foreground], colors[surface]),
      where: `${foreground} on ${surface}`,
    }))
    .filter(({ ratio }) => ratio < minimum)
    .map(({ ratio, where }) => `${where}: ${ratio.toFixed(2)}:1`);
}

const BACKDROPS = ["#ffffff", "#808080", "#000000"] as const;
/** Native draws a flat tint, `tint.top` or `tint.denseTop`. The web tests cover the bottom stop of the gradient. */
const GLASS_STOPS = ["top", "denseTop"] as const;

/** A glass tint (`#rrggbbaa`) laid over an opaque backdrop. */
function glassOver(glassTint: string, backdrop: string): string {
  return tint(
    glassTint.slice(0, 7),
    Number.parseInt(glassTint.slice(7, 9), 16) / 255,
    backdrop,
  );
}

/**
 * Glass text needs 4.5:1 (WCAG 1.4.3) and a control boundary needs 3:1
 * (WCAG 1.4.11) on the regular and the dense tint, over a white, a mid grey
 * and a black backdrop.
 */
function glassFailures(glass: NativeTheme["glass"]): string[] {
  const roles = [
    { color: glass.mutedForeground, minimum: 4.5, name: "muted text" },
    { color: glass.input, minimum: 3, name: "input border" },
  ];
  return GLASS_STOPS.flatMap((stop) =>
    BACKDROPS.flatMap((backdrop) =>
      roles.flatMap(({ color, minimum, name }) => {
        const ratio = contrastRatio(
          color,
          glassOver(glass.tint[stop], backdrop),
        );
        return ratio < minimum
          ? [`${name} on ${stop} over ${backdrop}: ${ratio.toFixed(2)}:1`]
          : [];
      }),
    ),
  );
}

describe("glass contrast over any backdrop", () => {
  it.each([
    ["light", lightTheme],
    ["dark", darkTheme],
  ] as const)(
    "keeps %s muted text and input border legible",
    (_name, theme) => {
      expect(glassFailures(theme.glass)).toEqual([]);
    },
  );
});

const SEMANTIC_ROLES = Object.keys(designTokens.color.semantic);

const COLOR_SETS: readonly (readonly [string, NativeTheme["colors"]])[] = [
  ["core light", lightTheme.colors],
  ["core dark", darkTheme.colors],
  ["maia light", productThemes.maia.colors.light],
  ["maia dark", productThemes.maia.colors.dark],
  ["paas light", productThemes.paas.colors.light],
  ["paas dark", productThemes.paas.colors.dark],
];

describe("generated design contracts", () => {
  it("emits native-safe colors for both schemes", () => {
    const themes = [lightTheme, darkTheme];
    expect(
      themes.every(
        (theme) => Object.keys(theme.colors).length === SEMANTIC_ROLES.length,
      ),
    ).toBe(true);
    expect(
      themes
        .flatMap((theme) => Object.values(theme.colors))
        .every((color) => /^#[\da-f]{6}$/.test(color)),
    ).toBe(true);
  });

  it("draws the dark native surfaces pure black and keeps muted fills visible on them", () => {
    const { background, border, card, muted, popover } = darkTheme.colors;
    expect([background, card, popover]).toEqual([
      "#000000",
      "#000000",
      "#000000",
    ]);
    expect(muted).toBe("#262626");
    expect(border).toBe("#262626");
  });

  it("defines the status and diff roles next to the shadcn set", () => {
    expect(SEMANTIC_ROLES).toEqual(
      expect.arrayContaining([
        "success",
        "successForeground",
        "warning",
        "warningForeground",
        "info",
        "infoForeground",
        "diffAdded",
        "diffRemoved",
      ]),
    );
  });

  describe.each(COLOR_SETS)("%s contrast contract", (_, colors) => {
    it("keeps every text pair at 4.5:1", () => {
      expect(contrastFailures(colors, TEXT_PAIRS, 4.5)).toEqual([]);
    });

    it("keeps status text legible on its 10% tint", () => {
      const failures = STATUS_ROLES.filter(
        (role) =>
          contrastRatio(
            colors[role],
            tint(colors[role], 0.1, colors.background),
          ) < 4.5,
      );
      expect(failures).toEqual([]);
    });

    it("keeps control boundaries and the focus ring at 3:1", () => {
      expect(contrastFailures(colors, BOUNDARY_PAIRS, 3)).toEqual([]);
    });
  });

  it("converts shared dimensions to native points", () => {
    expect(nativeTokens.spacing[1]).toBe(4);
    expect(nativeTokens.spacing[4]).toBe(16);
    expect(nativeTokens.spacing[16]).toBe(64);
    expect(nativeTokens.spacing[24]).toBe(96);
    expect(nativeTokens.radius).toMatchObject({
      control: 4,
      full: 9999,
      md: 8,
      surface: 6,
    });
    expect(nativeTokens.typography.scale.body).toEqual({
      fontSize: 14,
      lineHeight: 21,
    });
  });

  it("keeps the portable pilot contract explicit", () => {
    expect(componentContracts.components.button.props.variant.values).toEqual([
      "default",
      "destructive",
      "ghost",
      "link",
      "outline",
      "secondary",
    ]);
    expect(componentContracts.components.heading.props.level.values).toEqual([
      1, 2, 3, 4, 5, 6,
    ]);
  });
});

describe("product themes", () => {
  it.each(Object.entries(productThemes))(
    "%s defines every core role in both modes",
    (_, theme) => {
      expect(Object.keys(theme.colors.light).sort()).toEqual(
        [...SEMANTIC_ROLES].sort(),
      );
      expect(Object.keys(theme.colors.dark).sort()).toEqual(
        [...SEMANTIC_ROLES].sort(),
      );
    },
  );

  it("makes Maia's primary the ink colour (Ink: no accent) and keeps core accent a quiet surface", () => {
    // Maia is the default theme (issue #768): its light palette is the core one.
    expect(productThemes.maia.colors.light).toEqual(lightTheme.colors);
    const { dark, light } = productThemes.maia.colors;
    expect(dark.primary).toBe("#ffffff");
    expect(dark.primary).toBe(dark.foreground);
    expect(dark.background).toBe("#000000");
    expect(light.primary).toBe("#000000");
    expect(light.primary).toBe(light.foreground);
    expect(lightTheme.colors.primary).toBe("#000000");
    expect(light.background).toBe("#ffffff");
    expect(dark.accent).toBe("#262626");
    expect(dark.muted).toBe("#000000");
    expect(dark.secondary).toBe(dark.accent);
    expect(dark.border).toBe("#262626");
    expect(light.accent).toBe(light.muted);
  });

  it("keeps PaaS on the core neutrals and status tones", () => {
    const { dark, light } = productThemes.paas.colors;
    expect(light.primary).toBe(lightTheme.colors.primary);
    expect(dark.primary).toBe(darkTheme.colors.primary);
    expect(light.success).toBe(lightTheme.colors.success);
    expect(dark.warning).toBe(darkTheme.colors.warning);
    expect(productThemes.paas.defaultMode).toBe("dark");
    expect(productThemes.maia.defaultMode).toBeNull();
  });

  it("sets each theme's typefaces", () => {
    expect(productThemes.maia.typography.fontFamily).toEqual({
      display: "JetBrains Mono",
      mono: "JetBrains Mono",
      sans: "JetBrains Mono",
    });
    expect(productThemes.paas.typography.fontFamily).toEqual({
      display: "JetBrains Mono",
      mono: "JetBrains Mono",
      sans: "JetBrains Mono",
    });
  });

  it("gives Maia the default type scale and radius steps in points", () => {
    const { radius, typography } = productThemes.maia;
    expect(radius).toEqual(nativeTokens.radius);
    expect(radius).toMatchObject({
      control: 4,
      lg: 12,
      md: 8,
      sm: 4,
      surface: 6,
    });
    expect(typography.scale).toEqual(nativeTokens.typography.scale);
    expect(typography.scale.display.fontSize).toBe(28);
    expect(typography.scale.h1.fontSize).toBe(20);
    expect(typography.scale.h2.fontSize).toBe(14);
    expect(typography.scale.h5.fontSize).toBe(13);
    expect(typography.scale.h6.fontSize).toBe(13);
    expect(typography.scale.body.fontSize).toBe(14);
    expect(typography.scale.bodySmall.fontSize).toBe(13);
    expect(typography.scale.caption.fontSize).toBe(12);
    expect(typography.scale.label.fontSize).toBe(11);
    expect(typography.fontWeight).toMatchObject({
      body: 400,
      caption: 400,
      display: 600,
      heading: 500,
      label: 500,
    });
  });

  it("leaves product-specific status names out of the core roles", () => {
    expect(
      SEMANTIC_ROLES.filter((role) =>
        /implemented|candidate|deprecated|unsupported|planned|attention/i.test(
          role,
        ),
      ),
    ).toEqual([]);
  });
});

describe("tamagui output", () => {
  it("keys one theme per product and mode", () => {
    expect(Object.keys(tamaguiThemes).sort()).toEqual([
      "maia_dark",
      "maia_light",
      "paas_dark",
      "paas_light",
    ]);
  });

  it("derives each theme from the matching product palette", () => {
    expect(tamaguiThemes.maia_dark).toMatchObject({
      background: productThemes.maia.colors.dark.background,
      borderColor: productThemes.maia.colors.dark.border,
      color: productThemes.maia.colors.dark.foreground,
      primary: "#ffffff",
    });
    expect(tamaguiThemes.paas_light).toMatchObject({
      background: productThemes.paas.colors.light.background,
      borderColor: productThemes.paas.colors.light.border,
      color: productThemes.paas.colors.light.foreground,
    });
  });

  it("gives every theme the same keys with hex values", () => {
    const [first, ...rest] = Object.values(tamaguiThemes);
    const keys = Object.keys(first ?? {}).sort();
    expect(rest.map((theme) => Object.keys(theme).sort())).toEqual(
      rest.map(() => keys),
    );
    expect(
      Object.values(tamaguiThemes)
        .flatMap((theme) => Object.values(theme))
        .every((color) => /^#[\da-f]{6}$/.test(color)),
    ).toBe(true);
  });

  it("exposes the groups Tamagui's createTokens takes", () => {
    expect(Object.keys(tamaguiTokens).sort()).toEqual([
      "color",
      "radius",
      "size",
      "space",
      "zIndex",
    ]);
    expect(tamaguiTokens.space[5]).toBe(20);
    expect(tamaguiTokens.space[10]).toBe(40);
    expect(tamaguiTokens.radius.xl).toBe(16);
    expect(tamaguiTokens.color.primaryDark).toBe(darkTheme.colors.primary);
  });
});

describe("createNativeTheme", () => {
  it("accepts a product palette as its color override", () => {
    const theme = createNativeTheme("dark", {
      colors: productThemes.maia.colors.dark,
    });

    expect(theme.colors.primary).toBe("#ffffff");
    expect(theme.colors.muted).toBe("#000000");
    expect(theme.colors.muted).not.toBe(darkTheme.colors.muted);
  });

  it("merges semantic overrides without dropping defaults", () => {
    const theme = createNativeTheme("dark", {
      colors: { primary: "#123456" },
      spacing: { [4]: 20 },
    });

    expect(theme.colorScheme).toBe("dark");
    expect(theme.colors.primary).toBe("#123456");
    expect(theme.colors.background).toBe(darkTheme.colors.background);
    expect(theme.spacing[4]).toBe(20);
    expect(theme.spacing[2]).toBe(darkTheme.spacing[2]);
  });
});

describe("createNativeTheme input handling", () => {
  it("keeps the default token when an override value is undefined", () => {
    const theme = createNativeTheme("light", {
      colors: { primary: undefined },
      spacing: { [4]: undefined },
    });

    expect(theme.colors.primary).toBe(lightTheme.colors.primary);
    expect(theme.spacing[4]).toBe(lightTheme.spacing[4]);
  });

  it("falls back to the light theme for an unknown color scheme", () => {
    const theme = createNativeTheme("system" as never);

    expect(theme.colorScheme).toBe("light");
    expect(theme.colors).toEqual(lightTheme.colors);
  });

  it("does not mutate the shared themes", () => {
    createNativeTheme("dark", { colors: { primary: "#123456" } });

    expect(darkTheme.colors.primary).not.toBe("#123456");
  });
});

const GLASS_SCHEMES: readonly (readonly [string, NativeTheme])[] = [
  ["light", lightTheme],
  ["dark", darkTheme],
];

const ALPHA_COLOR = /^#[\da-f]{8}$/;
const OPAQUE_COLOR = /^#[\da-f]{6}$/;

describe("native glass tokens", () => {
  it("rides on the theme for each scheme and survives overrides", () => {
    expect(lightTheme.glass).toBe(nativeTokens.glass.light);
    expect(darkTheme.glass).toBe(nativeTokens.glass.dark);
    expect(createNativeTheme("dark").glass).toBe(darkTheme.glass);
    expect(
      createNativeTheme("light", { colors: { primary: "#123456" } }).glass,
    ).toBe(lightTheme.glass);
  });

  describe.each(GLASS_SCHEMES)("%s", (_, theme) => {
    const { colors, glass } = theme;
    const { solid, ...surface } = glass;

    it("names its steps after the design tokens", () => {
      expect(Object.keys(glass.blur)).toEqual(
        Object.keys(designTokens.blur.glass),
      );
      expect(Object.keys(glass.tint)).toHaveLength(
        Object.keys(designTokens.material.glass).filter((name) =>
          name.startsWith("tint-"),
        ).length,
      );
      expect(Object.keys(glass.shadow)).toEqual(["glass", "glassFloating"]);
    });

    it("writes tint and hairline with alpha, and the text roles opaque", () => {
      const withAlpha = [...Object.values(glass.tint), glass.hairline];
      const opaque = [glass.foreground, glass.mutedForeground, glass.input];

      expect(withAlpha.filter((color) => !ALPHA_COLOR.test(color))).toEqual([]);
      expect(opaque.filter((color) => !OPAQUE_COLOR.test(color))).toEqual([]);
      expect(glass.foreground).toBe(colors.foreground);
    });

    it("keeps every blur at or under the budget ceiling", () => {
      const ceiling = Number.parseFloat(designTokens.blur.glass.lg.value);

      expect(glass.blur.lg).toBe(ceiling);
      expect(Math.max(...Object.values(glass.blur))).toBe(ceiling);
    });

    it.each(Object.entries(glass.shadow))(
      "gives %s the React Native shadow props and an elevation",
      (_name, shadow) => {
        expect(shadow.shadowColor).toMatch(OPAQUE_COLOR);
        expect(shadow.shadowOpacity).toBeGreaterThan(0);
        expect(shadow.shadowOpacity).toBeLessThanOrEqual(1);
        expect(shadow.shadowRadius).toBeGreaterThan(0);
        expect(Number.isInteger(shadow.elevation)).toBe(true);
        expect(shadow.elevation).toBeGreaterThan(0);
        expect(Object.keys(shadow.shadowOffset)).toEqual(["height", "width"]);
      },
    );

    it("raises the floating shadow above the plain one", () => {
      expect(glass.shadow.glassFloating.elevation).toBeGreaterThan(
        glass.shadow.glass.elevation,
      );
    });

    it("has a solid fallback of the same shape: opaque, unblurred, the Card color", () => {
      expect(Object.keys(solid)).toEqual(Object.keys(surface));
      expect(Object.keys(solid.tint)).toEqual(Object.keys(surface.tint));
      expect(Object.values(solid.tint)).toEqual(
        Object.values(solid.tint).map(() => colors.card),
      );
      expect(solid.hairline).toBe(colors.border);
      expect(Object.values(solid.blur)).toEqual(
        Object.values(solid.blur).map(() => 0),
      );
      // The solid shadows are the raised and floating ones, which are none.
      expect(
        Object.values(solid.shadow).map((shadow) => [
          shadow.elevation,
          shadow.shadowOpacity,
          shadow.shadowRadius,
        ]),
      ).toEqual(Object.values(solid.shadow).map(() => [0, 0, 0]));
    });

    it("keeps text and control boundaries legible on the solid fallback", () => {
      const ground = solid.tint.top;
      const ratios = {
        foreground: contrastRatio(solid.foreground, ground),
        input: contrastRatio(solid.input, ground),
        mutedForeground: contrastRatio(solid.mutedForeground, ground),
      };

      expect(ratios.foreground).toBeGreaterThanOrEqual(4.5);
      expect(ratios.mutedForeground).toBeGreaterThanOrEqual(4.5);
      expect(ratios.input).toBeGreaterThanOrEqual(3);
    });
  });
});

describe("native glass override", () => {
  it("replaces one tint step and keeps the rest of the glass tokens", () => {
    const { glass } = createNativeTheme("light", {
      glass: { tint: { top: "#11223344" } },
    });

    expect(glass.tint).toEqual({ ...lightTheme.glass.tint, top: "#11223344" });
    expect(glass.blur).toEqual(lightTheme.glass.blur);
    expect(glass.shadow).toEqual(lightTheme.glass.shadow);
    expect(glass.solid).toEqual(lightTheme.glass.solid);
  });

  it("replaces the plain color roles, the blur steps and the shadows", () => {
    const shadow = { ...lightTheme.glass.shadow.glass, elevation: 3 };
    const { glass } = createNativeTheme("light", {
      glass: {
        blur: { lg: 16 },
        foreground: "#101010",
        hairline: "#ffffff80",
        input: "#202020",
        mutedForeground: "#303030",
        shadow: { glass: shadow },
      },
    });

    expect(glass.blur).toEqual({ ...lightTheme.glass.blur, lg: 16 });
    expect(glass.foreground).toBe("#101010");
    expect(glass.hairline).toBe("#ffffff80");
    expect(glass.input).toBe("#202020");
    expect(glass.mutedForeground).toBe("#303030");
    expect(glass.shadow).toEqual({ ...lightTheme.glass.shadow, glass: shadow });
  });

  it("tunes the solid fallback apart from the glass surface", () => {
    const { glass } = createNativeTheme("dark", {
      glass: { solid: { hairline: "#abcdef", tint: { top: "#010203" } } },
    });

    expect(glass.solid.hairline).toBe("#abcdef");
    expect(glass.solid.tint).toEqual({
      ...darkTheme.glass.solid.tint,
      top: "#010203",
    });
    expect(glass.hairline).toBe(darkTheme.glass.hairline);
    expect(glass.tint).toEqual(darkTheme.glass.tint);
  });

  it("keeps the default token when a glass override value is undefined", () => {
    const { glass } = createNativeTheme("light", {
      glass: {
        hairline: undefined,
        solid: { hairline: undefined },
        tint: { top: undefined },
      },
    });

    expect(glass).toEqual(lightTheme.glass);
  });

  it("leaves the generated tokens and the other scheme untouched", () => {
    const before = structuredClone(lightTheme.glass);
    const dark = createNativeTheme("dark", {
      glass: { tint: { top: "#00000001" } },
    });

    expect(dark.glass.tint.top).toBe("#00000001");
    expect(lightTheme.glass).toEqual(before);
    expect(darkTheme.glass.tint.top).not.toBe("#00000001");
    expect(createNativeTheme("light").glass).toBe(lightTheme.glass);
  });
});
