import { badgeRecipe } from "../../src/components/atoms/badge/badge.recipe.ts";
import { isStatusTone, statusDotVariants } from "../../src/lib/status-dot.ts";
import { cn } from "../../src/lib/utils.ts";
import { cva, type VariantProps } from "../../src/lib/variants.ts";

const badgeVariants = cva(badgeRecipe.base, badgeRecipe);

type BadgeStyleProps = Omit<VariantProps<typeof badgeVariants>, "dot"> & {
  className?: string | undefined;
  dot?: boolean | undefined;
};

/** Resolve the classes for the semantic root and optional decoration. */
export function resolveBadgeStyles({
  border,
  className,
  dot = false,
  size,
  tone,
  variant,
}: BadgeStyleProps = {}) {
  const statusTone = isStatusTone(tone) ? tone : undefined;
  const surface = variant ?? (statusTone ? "secondary" : "default");
  const dotTone = tone === "danger-tint" ? "danger" : statusTone;

  return {
    rootClass: cn(
      badgeVariants({ border, dot, size, tone, variant: surface }),
      className,
    ),
    dotClass: dot ? statusDotVariants({ tone: dotTone }) : undefined,
  };
}

// The WC build shares the class resolver across all three entry points.
export { cn, cva };
