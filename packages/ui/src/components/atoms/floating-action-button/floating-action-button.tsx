"use client";

import { memo } from "react";

import type { ReactNode } from "react";

import { FOCUS_RING } from "../../../lib/focus-ring";
import { HIT_AREA } from "../../../lib/hit-area";
import { named } from "../../../lib/named";
import { cn } from "../../../lib/utils";

export type FloatingActionButtonProps = {
  "aria-label": string;
  children: ReactNode;
  className?: string;
  onClick: () => void;
  position?: "bottom-left" | "bottom-right";
};

function FloatingActionButtonImpl({
  "aria-label": ariaLabel,
  children,
  className,
  onClick,
  position = "bottom-right",
}: FloatingActionButtonProps): React.ReactNode {
  return (
    <button
      aria-label={ariaLabel}
      className={cn(
        HIT_AREA,
        "fixed z-40 flex size-12 items-center justify-center rounded-full",
        "bg-primary text-primary-foreground shadow-lg",
        "transition-transform hover:scale-110",
        FOCUS_RING,
        position === "bottom-right" && "bottom-20 right-4 sm:bottom-4",
        position === "bottom-left" && "bottom-20 left-4 sm:bottom-4",
        className,
      )}
      onClick={onClick}
      type="button"
    >
      {children}
    </button>
  );
}

export const FloatingActionButton = /* @__PURE__ */ named(
  "FloatingActionButton",
  /* @__PURE__ */ memo(FloatingActionButtonImpl),
);
