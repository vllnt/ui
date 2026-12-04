import { readFileSync } from "node:fs";
import { join } from "node:path";

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { isStatusTone } from "../../../lib/status-dot";
import { cn } from "../../../lib/utils";
import { cva } from "../../../lib/variants";

import { Badge } from "./badge";

/**
 * Badge's `cva` call on `main` (f2ad94ee), before its classes moved to
 * `badge.recipe.ts`: the fixture of the identity test below. Delete this file
 * when Badge's classes change on purpose.
 */
const badgeVariantsOnMain = cva(
  "inline-flex items-center rounded-full border font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    compoundVariants: [
      {
        class:
          "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/80",
        tone: "danger-solid",
      },
      {
        class:
          "border-destructive/30 bg-destructive/10 text-foreground hover:bg-destructive/15",
        tone: "danger-tint",
      },
      {
        class:
          "border-transparent bg-primary text-primary-foreground hover:bg-primary/80",
        tone: "solid",
      },
      { border: "none", class: "border-transparent" },
      { border: "strong", class: "border-foreground" },
    ],
    defaultVariants: {
      dot: false,
      size: "default",
      variant: "default",
    },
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
        default:
          "border-transparent bg-primary text-primary-foreground hover:bg-primary/80",
        destructive:
          "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/80",
        outline: "text-foreground",
        secondary:
          "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
        soft: "border-transparent bg-muted text-foreground hover:bg-secondary/80",
      },
    },
  },
);

const variants = [
  undefined,
  "default",
  "destructive",
  "outline",
  "secondary",
  "soft",
] as const;
const tones = [
  undefined,
  "danger",
  "danger-solid",
  "danger-tint",
  "info",
  "neutral",
  "primary",
  "solid",
  "success",
  "warning",
] as const;
const sizes = [undefined, "default", "header", "inline", "sm"] as const;
const borders = [undefined, "none", "strong"] as const;
const dots = [undefined, false, true] as const;

const combinations = variants.flatMap((variant) =>
  tones.flatMap((tone) =>
    sizes.flatMap((size) =>
      borders.flatMap((border) =>
        dots.map((dot) => ({ border, dot, size, tone, variant })),
      ),
    ),
  ),
);

/** The class Badge put on its root on `main`, with Badge's own surface rule. */
function classOnMain({
  border,
  dot,
  size,
  tone,
  variant,
}: (typeof combinations)[number]): string {
  const surface = variant ?? (isStatusTone(tone) ? "secondary" : "default");
  return cn(
    badgeVariantsOnMain({
      border,
      dot: dot ?? false,
      size,
      tone,
      variant: surface,
    }),
  );
}

function rootClass(markup: string): string | undefined {
  return /^<span class="([^"]*)"/.exec(markup)?.[1];
}

describe("Badge style recipe", () => {
  it("renders the classes Badge rendered on main for every prop combination", () => {
    const differences = combinations.flatMap((combination) => {
      const rendered = rootClass(
        renderToStaticMarkup(<Badge {...combination}>Label</Badge>),
      );
      const expected = classOnMain(combination);
      return rendered === expected ? [] : [{ combination, expected, rendered }];
    });

    expect(combinations).toHaveLength(6 * 10 * 5 * 3 * 3);
    expect(differences).toEqual([]);
  });

  it("imports nothing, so a renderer that is not React can read it", () => {
    const source = readFileSync(
      join(import.meta.dirname, "badge.recipe.ts"),
      "utf8",
    );

    expect(source).not.toMatch(/^\s*(?:import|export\s[^=]*\bfrom)\b/m);
    expect(source).not.toMatch(/\brequire\(|\bimport\(/);
  });
});
