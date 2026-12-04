/**
 * Badge's style recipe: every class Badge draws, as plain data any web renderer
 * can read. It imports nothing, so a renderer that is not React (Web
 * Components, Vue, Svelte, Solid) uses the same classes and cannot drift.
 *
 * A recipe has the shape of a `cva` config plus its base classes:
 *
 * - `base`: classes on every instance.
 * - `variants`: for each prop, the classes of each value. A value with no
 *   classes of its own (`""`) still lists the prop's allowed values.
 * - `compoundVariants`: classes added when every listed prop matches.
 * - `defaultVariants`: the value used when a prop is not given.
 *
 * Resolve it with `cva(recipe.base, recipe)` from `lib/variants` (no React, no
 * dependencies) or with `class-variance-authority`, which gives the same
 * output, then merge the result with the package's `cn` (`lib/utils`,
 * tailwind-merge). The merge is part of the recipe's meaning: it lets a later
 * class replace an earlier one, so a surface `tone` replaces the `variant`
 * surface. With `variant: "secondary"` and `tone: "danger-tint"`, `cva` returns
 * both `bg-secondary` and `bg-destructive/10`, and `cn` drops the secondary
 * classes.
 *
 * Badge adds one rule outside the recipe: a status tone (`neutral`, `primary`,
 * `info`, `success`, `warning`, `danger`) with no `variant` uses the
 * `secondary` surface. `badge.recipe.test.tsx` checks that every prop
 * combination renders the classes Badge rendered before the recipe.
 */

const filledDestructive =
  "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/80";
const filledPrimary =
  "border-transparent bg-primary text-primary-foreground hover:bg-primary/80";

export const badgeRecipe = {
  base: "inline-flex items-center rounded-full border font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  compoundVariants: [
    { class: filledDestructive, tone: "danger-solid" } as const,
    {
      class:
        "border-destructive/30 bg-destructive/10 text-foreground hover:bg-destructive/15",
      tone: "danger-tint",
    } as const,
    { class: filledPrimary, tone: "solid" } as const,
    { border: "none", class: "border-transparent" } as const,
    { border: "strong", class: "border-foreground" } as const,
  ],
  defaultVariants: {
    dot: false,
    size: "default",
    variant: "default",
  } as const,
  variants: {
    border: {
      none: "",
      strong: "",
    },
    dot: {
      false: "",
      true: "gap-1.5",
    },
    size: {
      default: "px-2.5 py-0.5 text-xs",
      header: "px-3 py-1 text-sm",
      inline: "px-1.5 py-0 text-[10px] leading-4",
      sm: "px-2 py-0 text-[11px] leading-[1.125rem]",
    },
    tone: {
      danger: "",
      "danger-solid": "",
      "danger-tint": "",
      info: "",
      neutral: "",
      primary: "",
      solid: "",
      success: "",
      warning: "",
    },
    variant: {
      default: filledPrimary,
      destructive: filledDestructive,
      outline: "text-foreground",
      secondary:
        "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
      soft: "border-transparent bg-muted text-foreground hover:bg-secondary/80",
    },
  },
};
