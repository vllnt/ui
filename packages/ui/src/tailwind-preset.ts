import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import type { Config } from "tailwindcss";
import type { PluginAPI } from "tailwindcss/types/config";

import { animatePlugin } from "./tailwind-animate";

const __dirname = dirname(fileURLToPath(import.meta.url));

const choiceSelector = ".ui-hit-area-choice";
const choiceScope = `:where([data-hit-row], :has(> :is([role=group], [role=radiogroup]) ${choiceSelector}))`;
const choiceWrapper = `:where(${choiceScope} :is(div, span):not([tabindex]):has(${choiceSelector}))`;
const besideWrappedChoice = `:where(:has(+ :is(div, span) > ${choiceSelector}), :is(div, span):has(> ${choiceSelector}) + *)`;
const hitExtension = {
  content: '""',
  height: "100%",
  left: "50%",
  minHeight: "var(--target-min, 1.5rem)",
  minWidth: "var(--target-min, 1.5rem)",
  position: "absolute",
  top: "50%",
  transform: "translate(-50%, -50%)",
  width: "100%",
};

const hitAreaStyles: Parameters<PluginAPI["addComponents"]>[0] = [
  { ".ui-hit-area::after": hitExtension },
  {
    // Touch and spatial targets reserve space around the 16 px glyph.
    [choiceSelector]: {
      "--choice-pad":
        "clamp(0px,var(--target-min) - var(--size-target-pointer,1.5rem),var(--target-min)/2 - .5rem)",
      alignItems: "center",
      display: "inline-grid",
      // Keep the indicator inside the choice's borders, as in normal flow.
      gridTemplateColumns: "100%",
      margin: "var(--choice-pad)",
      position: "static",
    },
  },
  {
    // Grid aligns the absolute targets without positioning the control. The
    // clipped face has an exact edge even when the browser rounds native hits.
    [`${choiceSelector}::before, ${choiceSelector}::after`]: {
      clipPath: "inset(0)",
      content: '""',
      height: "var(--target-min,1.5rem)",
      placeSelf: "center",
      position: "absolute",
      width: "var(--target-min,1.5rem)",
    },
  },
  {
    [`${choiceSelector}::after`]: {
      height: "calc(1rem + 2 * var(--choice-pad))",
      width: "calc(1rem + 2 * var(--choice-pad))",
      zIndex: "1",
    },
    [`:where(${choiceSelector}) ~ label`]: { zIndex: "1" },
  },
  {
    [`${choiceScope} ${choiceSelector}::before`]: { zIndex: "-2" },
    [`:where(${choiceScope}:has(${choiceSelector}):not(${choiceScope} *))`]: {
      isolation: "isolate",
    },
  },
  {
    // Raise the adjacent control's face above the isolated choice wrapper.
    // A single-action wrapper can sit between the control and the row.
    [`.ui-hit-area${besideWrappedChoice}::before, :where(div, span)${besideWrappedChoice} > .ui-hit-area:where(:only-child)::before`]:
      {
        clipPath: "inset(0)",
        content: '""',
        inset: "0",
        position: "absolute",
        zIndex: "1",
      },
  },
  {
    // A layout wrapper's empty space must let a press reach the extension.
    [`${choiceWrapper} > *`]: { pointerEvents: "auto" },
    [choiceWrapper]: { pointerEvents: "none" },
  },
  {
    // Keep Magnetic's pointer-mode paint compositing.
    ":where(:root[data-input=pointer] .ui-magnetic-button)": {
      willChange: "transform",
    },
    "@media not all and (pointer: coarse)": {
      ":where(:root:not([data-input=touch], [data-input=spatial]) .ui-magnetic-button)":
        { willChange: "transform" },
    },
  },
  {
    // An explicit row marker opts in to this stacking order.
    ":where([data-hit-row])": { isolation: "isolate" },
    // A moving button paints as a unit. In an opted-in row, put its whole
    // stacking context behind sibling faces and above their extensions.
    ":where([data-hit-row]) > :where(.ui-magnetic-button)": {
      zIndex: "-1",
    },
    ":where([data-hit-row], [data-hit-row] > [data-slot=checkbox-group-item]) > :where(.ui-hit-area:not(.ui-hit-area-choice))::after":
      {
        zIndex: "-1",
      },
    ":where([data-hit-row]:has(> .ui-magnetic-button)) > :where(.ui-hit-area:not(.ui-hit-area-choice))::after":
      { zIndex: "-2" },
  },
  {
    ".ui-effect-clip": {
      alignItems: "inherit",
      alignSelf: "stretch",
      borderRadius: "inherit",
      display: "inline-flex",
      flex: "auto",
      justifyContent: "inherit",
      minWidth: "0",
    },
    ".ui-effect-clip[style]": {
      border: "inherit",
      borderColor: "transparent",
      overflow: "hidden",
      padding: "inherit",
      position: "relative",
    },
    // The measured frame clips the painted contents and leaves the
    // button's hit-area pseudo-element outside that clip.
    ".ui-hit-area:has(> :where(.ui-effect-clip[style]))": {
      overflow: "visible",
    },
  },
];

const preset: Partial<Config> = {
  content: [
    join(__dirname, "**/*.js"),
    // These two files list class names as data. Scanning them would add
    // utilities to the consumer's CSS that no component uses.
    `!${join(__dirname, "tailwind-animate.js")}`,
    `!${join(__dirname, "lib/tailwind-merge-config.js")}`,
  ],
  darkMode: ["class"],
  plugins: [
    animatePlugin,
    // The preset provides these defaults when the app imports theme variables.
    ({ addComponents }: PluginAPI) => {
      addComponents(hitAreaStyles);
    },
  ],
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        shimmer: "shimmer 2s infinite",
      },
      // The large radius steps follow the surface radius, so a component's
      // `rounded-xl` or `rounded-2xl` takes the theme's corner like the rest.
      borderRadius: {
        "2xl": "var(--radius-surface)",
        "3xl": "var(--radius-surface)",
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
        xl: "var(--radius-surface)",
      },
      // Every shadow step reads a theme shadow token, so the flat default theme
      // (no shadows) removes them all and a theme with shadows brings them back.
      boxShadow: {
        "2xl": "var(--shadow-floating)",
        DEFAULT: "var(--shadow-raised)",
        lg: "var(--shadow-overlay)",
        md: "var(--shadow-overlay)",
        sm: "var(--shadow-raised)",
        xl: "var(--shadow-floating)",
      },
      colors: {
        accent: {
          DEFAULT: "oklch(var(--accent) / <alpha-value>)",
          foreground: "oklch(var(--accent-foreground) / <alpha-value>)",
        },
        background: "oklch(var(--background) / <alpha-value>)",
        border: "oklch(var(--border) / <alpha-value>)",
        card: {
          DEFAULT: "oklch(var(--card) / <alpha-value>)",
          foreground: "oklch(var(--card-foreground) / <alpha-value>)",
        },
        composer: "oklch(var(--composer-border) / <alpha-value>)",
        destructive: {
          DEFAULT: "oklch(var(--destructive) / <alpha-value>)",
          foreground: "oklch(var(--destructive-foreground) / <alpha-value>)",
        },
        diff: {
          added: "oklch(var(--diff-added) / <alpha-value>)",
          removed: "oklch(var(--diff-removed) / <alpha-value>)",
        },
        foreground: "oklch(var(--foreground) / <alpha-value>)",
        info: {
          DEFAULT: "oklch(var(--info) / <alpha-value>)",
          foreground: "oklch(var(--info-foreground) / <alpha-value>)",
        },
        input: "oklch(var(--vllnt-glass-input, var(--input)) / <alpha-value>)",
        muted: {
          DEFAULT: "oklch(var(--muted) / <alpha-value>)",
          foreground:
            "oklch(var(--vllnt-glass-muted-foreground, var(--muted-foreground)) / <alpha-value>)",
        },
        pill: {
          border: "oklch(var(--pill-border) / <alpha-value>)",
          DEFAULT: "oklch(var(--pill) / <alpha-value>)",
        },
        popover: {
          DEFAULT: "oklch(var(--popover) / <alpha-value>)",
          foreground: "oklch(var(--popover-foreground) / <alpha-value>)",
        },
        primary: {
          DEFAULT: "oklch(var(--primary) / <alpha-value>)",
          foreground: "oklch(var(--primary-foreground) / <alpha-value>)",
        },
        ring: "oklch(var(--ring) / <alpha-value>)",
        secondary: {
          DEFAULT: "oklch(var(--secondary) / <alpha-value>)",
          foreground: "oklch(var(--secondary-foreground) / <alpha-value>)",
        },
        sidebar: "oklch(var(--sidebar) / <alpha-value>)",
        status: {
          done: "oklch(var(--status-done) / <alpha-value>)",
          failed: "oklch(var(--status-failed) / <alpha-value>)",
          "needs-you": "oklch(var(--status-needs-you) / <alpha-value>)",
          ring: "oklch(var(--status-ring) / <alpha-value>)",
          unread: "oklch(var(--status-unread) / <alpha-value>)",
        },
        success: {
          DEFAULT: "oklch(var(--success) / <alpha-value>)",
          foreground: "oklch(var(--success-foreground) / <alpha-value>)",
        },
        warning: {
          DEFAULT: "oklch(var(--warning) / <alpha-value>)",
          foreground: "oklch(var(--warning-foreground) / <alpha-value>)",
        },
      },
      fontFamily: {
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      height: {
        "control-xs": "var(--size-control-xs)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        shimmer: {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(100%)" },
        },
      },
      minHeight: {
        target: "var(--size-target-min)",
      },
      minWidth: {
        target: "var(--size-target-min)",
      },
    },
  },
};

export default preset;
