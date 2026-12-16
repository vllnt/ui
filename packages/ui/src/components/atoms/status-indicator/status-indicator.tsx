import * as React from "react";

import { named } from "../../../lib/named";
import { cn } from "../../../lib/utils";
import { cva, type VariantProps } from "../../../lib/variants";

const statusIndicatorVariants = /* @__PURE__ */ cva(
  "inline-flex items-center justify-center gap-2 rounded-full border font-medium transition-colors",
  {
    compoundVariants: [
      {
        className: "border-border text-foreground",
        tone: "neutral",
        variant: "outline",
      },
      {
        className: "border-transparent bg-muted text-foreground",
        tone: "neutral",
        variant: "soft",
      },
      {
        className: "bg-foreground text-background",
        tone: "neutral",
        variant: "solid",
      },
      {
        className: "border-success/40 text-success",
        tone: "success",
        variant: "outline",
      },
      {
        className: "bg-success/10 text-success",
        tone: "success",
        variant: "soft",
      },
      {
        className: "bg-success text-success-foreground",
        tone: "success",
        variant: "solid",
      },
      {
        className: "border-warning/40 text-warning",
        tone: "warning",
        variant: "outline",
      },
      {
        className: "bg-warning/10 text-warning",
        tone: "warning",
        variant: "soft",
      },
      {
        className: "bg-warning text-warning-foreground",
        tone: "warning",
        variant: "solid",
      },
      {
        className: "border-destructive/40 text-destructive",
        tone: "danger",
        variant: "outline",
      },
      {
        className: "bg-destructive/10 text-destructive",
        tone: "danger",
        variant: "soft",
      },
      {
        className: "bg-destructive text-destructive-foreground",
        tone: "danger",
        variant: "solid",
      },
      {
        className: "border-info/40 text-info",
        tone: "info",
        variant: "outline",
      },
      {
        className: "bg-info/10 text-info",
        tone: "info",
        variant: "soft",
      },
      {
        className: "bg-info text-info-foreground",
        tone: "info",
        variant: "solid",
      },
    ],
    defaultVariants: {
      size: "md",
      tone: "neutral",
      variant: "soft",
    },
    variants: {
      size: {
        lg: "min-h-8 px-3 text-sm",
        md: "min-h-7 px-2.5 text-xs",
        sm: "min-h-6 px-2 text-[11px]",
      },
      tone: {
        danger: "",
        info: "",
        neutral: "",
        success: "",
        warning: "",
      },
      variant: {
        outline: "bg-background",
        soft: "border-transparent",
        solid: "border-transparent text-primary-foreground",
      },
    },
  },
);

const dotVariants = /* @__PURE__ */ cva("rounded-full", {
  defaultVariants: {
    size: "md",
    tone: "neutral",
  },
  variants: {
    size: {
      lg: "size-2.5",
      md: "size-2",
      sm: "size-1.5",
    },
    tone: {
      danger: "bg-destructive",
      info: "bg-info",
      neutral: "bg-muted-foreground",
      success: "bg-success",
      warning: "bg-warning",
    },
  },
});

const iconVariants = /* @__PURE__ */ cva(
  "inline-flex shrink-0 [&>svg]:size-full",
  {
    defaultVariants: {
      size: "md",
      tone: "neutral",
    },
    variants: {
      size: {
        lg: "size-4",
        md: "size-3.5",
        sm: "size-3",
      },
      tone: {
        danger: "text-destructive",
        info: "text-info",
        neutral: "text-muted-foreground",
        success: "text-success",
        warning: "text-warning",
      },
    },
  },
);

/** Props for the {@link StatusIndicator} component. */
export type StatusIndicatorProps = React.HTMLAttributes<HTMLSpanElement> &
  VariantProps<typeof statusIndicatorVariants> & {
    /**
     * Mark shown before the label in place of the dot. The pill keeps its tone
     * tint and the tone colours the icon alone, so the label stays foreground
     * (a `solid` pill draws the icon in its label colour). The icon reads at
     * 3:1 on the pill in every tone and variant. Decorative (`aria-hidden`):
     * give an indicator with no label an `aria-label`.
     */
    icon?: React.ReactNode;
    label?: string;
    pulse?: boolean;
    showDot?: boolean;
  };

/**
 * Status pill: a dot or an `icon`, then a label.
 * @example
 * <StatusIndicator tone="success">Operational</StatusIndicator>
 * <StatusIndicator icon={<CircleAlert />} tone="warning">Degraded</StatusIndicator>
 */
const StatusIndicator = /* @__PURE__ */ named(
  "StatusIndicator",
  ({
    children,
    className,
    icon,
    label,
    pulse = false,
    ref: reference,
    showDot = true,
    size,
    tone,
    variant,
    ...props
  }: StatusIndicatorProps & { ref?: React.Ref<HTMLSpanElement> }) => {
    const content = children ?? label;
    const pulseClass = pulse
      ? "animate-pulse motion-reduce:animate-none"
      : undefined;

    return (
      <span
        className={cn(
          statusIndicatorVariants({ size, tone, variant }),
          icon && variant !== "solid" && "text-foreground",
          className,
        )}
        ref={reference}
        {...props}
      >
        {icon ? (
          <span
            aria-hidden="true"
            className={cn(
              iconVariants({ size, tone }),
              variant === "solid" && "text-current",
              pulseClass,
            )}
          >
            {icon}
          </span>
        ) : showDot ? (
          <span
            aria-hidden="true"
            className={cn(
              dotVariants({ size, tone }),
              variant === "solid" && "bg-current",
              pulseClass,
            )}
          />
        ) : null}
        {content}
      </span>
    );
  },
);

export { dotVariants, StatusIndicator, statusIndicatorVariants };
