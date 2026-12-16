"use client";

import * as React from "react";

import {
  attachEffectButtonClip,
  EFFECT_BUTTON_FACE,
  EFFECT_BUTTON_SHEEN,
} from "../../../lib/effect-button-clip";
import { HIT_AREA } from "../../../lib/hit-area";
import { named } from "../../../lib/named";
import { cn } from "../../../lib/utils";

/** Props for {@link ShinyButton}. */
export type ShinyButtonProps = React.ComponentPropsWithoutRef<"button">;

/**
 * Secondary button with a slow sheen drifting across its surface on a loop.
 *
 * Respects `prefers-reduced-motion`: the sheen stays parked off-screen.
 *
 * @example
 * ```tsx
 * <ShinyButton>Learn more</ShinyButton>
 * ```
 */
export const ShinyButton = /* @__PURE__ */ named(
  "ShinyButton",
  ({
    children,
    className,
    ref,
    ...props
  }: ShinyButtonProps & { ref?: React.Ref<HTMLButtonElement> }) => {
    return (
      <button
        className={cn(
          HIT_AREA,
          EFFECT_BUTTON_FACE,
          "border border-border bg-secondary text-secondary-foreground hover:bg-secondary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          className,
        )}
        ref={ref}
        type="button"
        {...props}
      >
        <span
          className="ui-effect-clip"
          ref={(frame) => attachEffectButtonClip(frame)}
        >
          <span
            aria-hidden="true"
            className={EFFECT_BUTTON_SHEEN}
            style={{
              animationDuration: "3s",
              background:
                "linear-gradient(90deg, transparent, oklch(var(--foreground) / 0.15), transparent)",
            }}
          />
          <span className="relative z-10 inline-flex items-center gap-2">
            {children}
          </span>
        </span>
      </button>
    );
  },
);
