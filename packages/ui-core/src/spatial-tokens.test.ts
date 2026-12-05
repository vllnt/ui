/**
 * The spatial tokens as `@vllnt/ui-core` exports them (docs/foundations/SPATIAL.md
 * §4.1, §4.3, §4.4, check S2). This file writes every expected value out by hand, so
 * a change to `packages/design/tokens.json` fails here until this file agrees.
 */
import { designTokens, nativeTokens } from "./index";

const STEPS = ["z-0", "z-1", "z-2", "z-3", "z-4"] as const;
const MODES = ["light", "dark"] as const;
const STEP_MODES = STEPS.flatMap((step) =>
  MODES.map((mode) => ({ mode, step })),
);

type Mode = (typeof MODES)[number];

type ShadowLayer = {
  readonly blur: string;
  readonly color: string;
  readonly inset: boolean;
  readonly offsetX: string;
  readonly offsetY: string;
  readonly spread: string;
};

/** The React Native shadow of a step with no shadow layers. */
const NO_SHADOW = {
  elevation: 0,
  shadowColor: "#000000",
  shadowOffset: { height: 0, width: 0 },
  shadowOpacity: 0,
  shadowRadius: 0,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** The node a `{a.b.c}` reference names, read from the exported designTokens. */
function tokenAt(reference: string): unknown {
  const path = /^\{(.+)\}$/.exec(reference)?.[1];
  if (path === undefined) throw new Error(`${reference} is not a reference`);
  return path.split(".").reduce<unknown>((node, key) => {
    if (!isRecord(node) || !(key in node)) {
      throw new Error(`${reference} is not an exported token`);
    }
    return node[key];
  }, designTokens);
}

/** A reference followed through `{…}` values down to its literal string. */
function literalAt(reference: string): string {
  const node = tokenAt(reference);
  const value = isRecord(node) ? node.value : node;
  if (typeof value !== "string") throw new Error(`${reference} has no value`);
  return value.startsWith("{") ? literalAt(value) : value;
}

/** The light and dark channels of a `{color.name}` reference (semantic roles first). */
function colorModes(reference: string): Record<Mode, string> {
  const name = reference.slice("{color.".length, -1);
  const node = tokenAt(
    name in designTokens.color.semantic
      ? `{color.semantic.${name}}`
      : reference,
  );
  if (
    !isRecord(node) ||
    typeof node.light !== "string" ||
    typeof node.dark !== "string"
  ) {
    throw new Error(`${reference} is not a color`);
  }
  return { dark: node.dark, light: node.light };
}

function isShadowName(name: string): name is keyof typeof designTokens.shadow {
  return Object.hasOwn(designTokens.shadow, name);
}

/** The shadow layers of one mode that a depth step's `shadow` value names. */
function stepShadowLayers(value: string, mode: Mode): readonly ShadowLayer[] {
  if (value === "none") return [];
  const name = value.slice("{shadow.".length, -1);
  if (!value.startsWith("{shadow.") || !isShadowName(name)) {
    throw new Error(`${value} is not a shadow token`);
  }
  return designTokens.shadow[name][mode];
}

/**
 * SPATIAL.md §4.1, `shadow` row: native draws a step's shadow as Android
 * `elevation` and the iOS shadow props, from the same token. Native draws one
 * outer layer, the one with the largest blur (a tie goes to the higher alpha);
 * `elevation` is round((offsetY + blur / 2) / 2), `shadowRadius` is blur / 2.
 */
function expectedNativeShadow(layers: readonly ShadowLayer[]) {
  const outer = layers.filter((layer) => !layer.inset);
  if (outer.length === 0) return NO_SHADOW;
  const alpha = (layer: ShadowLayer) =>
    Number.parseInt(layer.color.slice(7), 16);
  const drawn = outer.reduce((best, next) =>
    (Number(next.blur) - Number(best.blur) || alpha(next) - alpha(best)) > 0
      ? next
      : best,
  );
  const blur = Number(drawn.blur);
  const offsetY = Number(drawn.offsetY);
  return {
    elevation: Math.round((offsetY + blur / 2) / 2),
    shadowColor: drawn.color.slice(0, 7).toLowerCase(),
    shadowOffset: { height: offsetY, width: Number(drawn.offsetX) },
    shadowOpacity: Number((alpha(drawn) / 255).toFixed(3)),
    shadowRadius: blur / 2,
  };
}

describe("designTokens depth steps", () => {
  it("exports border, surface, shadow, offset and tint on z-0 to z-4", () => {
    const fields = Object.fromEntries(
      STEPS.map((step) => {
        const { border, offset, shadow, surface, tint } =
          designTokens.depth[step];
        return [
          step,
          {
            border: border.value,
            offset: offset.value,
            shadow: shadow.value,
            surface: surface.value,
            tint: tint.value,
          },
        ];
      }),
    );
    expect(fields).toEqual({
      "z-0": {
        border: "{color.border}",
        offset: "0px",
        shadow: "none",
        surface: "{color.background}",
        tint: "{material.glass.opacity.default}",
      },
      "z-1": {
        border: "{color.border}",
        offset: "2px",
        shadow: "{shadow.raised}",
        surface: "{color.card}",
        tint: "{material.glass.opacity.default}",
      },
      "z-2": {
        border: "{color.border}",
        offset: "8px",
        shadow: "{shadow.overlay}",
        surface: "{color.popover}",
        tint: "{material.glass.opacity.default}",
      },
      "z-3": {
        border: "{color.border-strong}",
        offset: "16px",
        shadow: "{shadow.floating}",
        surface: "{color.popover}",
        tint: "{material.glass.opacity.xl}",
      },
      "z-4": {
        border: "{color.border-strong}",
        offset: "32px",
        shadow: "{shadow.floating}",
        surface: "{color.popover}",
        tint: "{material.glass.opacity.xl}",
      },
    });
  });

  it("resolves each step's border and surface to their light and dark colors", () => {
    const colors = Object.fromEntries(
      STEPS.map((step) => {
        const { border, surface } = designTokens.depth[step];
        return [
          step,
          {
            border: colorModes(border.value),
            surface: colorModes(surface.value),
          },
        ];
      }),
    );
    const border = { dark: "0.2686 0 0", light: "0.9219 0 0" };
    const borderStrong = { dark: "0.3485 0 0", light: "0.9219 0 0" };
    const white = { dark: "0 0 0", light: "1 0 0" };
    expect(colors).toEqual({
      "z-0": { border, surface: white },
      "z-1": { border, surface: white },
      "z-2": { border, surface: white },
      "z-3": { border: borderStrong, surface: white },
      "z-4": { border: borderStrong, surface: white },
    });
  });

  it.each(STEP_MODES)(
    "resolves the $mode shadow of depth $step to no layers",
    ({ mode, step }) => {
      expect(
        stepShadowLayers(designTokens.depth[step].shadow.value, mode),
      ).toEqual([]);
    },
  );

  it("resolves each step's tint to the glass opacity", () => {
    const tints = STEPS.map((step) =>
      literalAt(designTokens.depth[step].tint.value),
    );
    expect(tints).toEqual(["0.82", "0.82", "0.82", "0.9", "0.9"]);
  });
});

describe("designTokens target sizes", () => {
  it("exports pointer, touch and spatial, and min equal to touch", () => {
    const { min, pointer, spatial, touch } = designTokens.size.target;
    expect({
      min: min.value,
      pointer: pointer.value,
      spatial: spatial.value,
      touch: touch.value,
    }).toEqual({
      min: "2.75rem",
      pointer: "1.5rem",
      spatial: "3.75rem",
      touch: "2.75rem",
    });
  });
});

describe("designTokens press and raise motion", () => {
  it("exports the duration and easing of press and raise", () => {
    const { press, raise } = designTokens.motion;
    expect({
      press: { duration: press.duration, easing: press.easing },
      raise: { duration: raise.duration, easing: raise.easing },
    }).toEqual({
      press: {
        duration: "{motion.duration.fast}",
        easing: "{motion.easing.enter}",
      },
      raise: {
        duration: "{motion.duration.base}",
        easing: "{motion.easing.enter}",
      },
    });
    expect({
      press: [literalAt(press.duration), literalAt(press.easing)],
      raise: [literalAt(raise.duration), literalAt(raise.easing)],
    }).toEqual({
      press: ["100ms", "ease-out"],
      raise: ["200ms", "ease-out"],
    });
  });
});

/** A native depth step with no shadow, from `[border, surface, offset, tint]`. */
function step([border, surface, offset, tint]: readonly [
  string,
  string,
  number,
  number,
]) {
  return { border, offset, shadow: NO_SHADOW, surface, tint };
}

describe("nativeTokens depth steps", () => {
  it("maps the light steps to native colors, points and opacity", () => {
    expect(nativeTokens.depth.light).toEqual({
      "z-0": step(["#e5e5e5", "#ffffff", 0, 0.82]),
      "z-1": step(["#e5e5e5", "#ffffff", 2, 0.82]),
      "z-2": step(["#e5e5e5", "#ffffff", 8, 0.82]),
      "z-3": step(["#e5e5e5", "#ffffff", 16, 0.9]),
      "z-4": step(["#e5e5e5", "#ffffff", 32, 0.9]),
    });
  });

  it("maps the dark steps to native colors, points and opacity", () => {
    expect(nativeTokens.depth.dark).toEqual({
      "z-0": step(["#262626", "#050505", 0, 0.82]),
      "z-1": step(["#262626", "#0a0a0a", 2, 0.82]),
      "z-2": step(["#262626", "#0a0a0a", 8, 0.82]),
      "z-3": step(["#3a3a3a", "#0a0a0a", 16, 0.9]),
      "z-4": step(["#3a3a3a", "#0a0a0a", 32, 0.9]),
    });
  });
});

describe("nativeTokens target sizes", () => {
  it("exports min, pointer, touch and spatial in points", () => {
    expect(nativeTokens.target).toEqual({
      min: 44,
      pointer: 24,
      spatial: 60,
      touch: 44,
    });
  });
});

describe("nativeTokens press and raise motion", () => {
  it("exports the duration in milliseconds and the easing", () => {
    expect({
      press: nativeTokens.motion.press,
      raise: nativeTokens.motion.raise,
    }).toEqual({
      press: { duration: 100, easing: "ease-out" },
      raise: { duration: 200, easing: "ease-out" },
    });
  });
});

describe("native depth shadow mapping", () => {
  it.each(STEP_MODES)(
    "draws the $mode depth $step shadow as elevation 0 and empty iOS shadow props",
    ({ mode, step: name }) => {
      const { shadow } = nativeTokens.depth[mode][name];
      expect(shadow).toEqual(NO_SHADOW);
      expect(shadow.elevation).toBe(0);
    },
  );

  it.each(STEP_MODES)(
    "takes the $mode depth $step elevation and iOS shadow props from its own shadow token",
    ({ mode, step: name }) => {
      const layers = stepShadowLayers(
        designTokens.depth[name].shadow.value,
        mode,
      );
      expect(nativeTokens.depth[mode][name].shadow).toEqual(
        expectedNativeShadow(layers),
      );
    },
  );

  it.each(MODES)(
    "maps the %s glass shadow layers by the same rule, so the rule is not vacuous",
    (mode) => {
      expect(nativeTokens.glass[mode].shadow.glass).toEqual(
        expectedNativeShadow(designTokens.shadow.glass[mode]),
      );
      expect(nativeTokens.glass[mode].shadow.glassFloating).toEqual(
        expectedNativeShadow(designTokens.shadow["glass-floating"][mode]),
      );
      expect(
        nativeTokens.glass[mode].shadow.glassFloating.elevation,
      ).toBeGreaterThan(0);
    },
  );
});
