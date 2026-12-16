"use client";

import { Minus, Plus, RotateCcw } from "lucide-react";

import { named } from "../../../lib/named";
import { cn } from "../../../lib/utils";
import { Button } from "../../atoms/button/button";

export type ZoomHUDProps = React.ComponentPropsWithoutRef<"div"> & {
  onReset?: () => void;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  zoom: number;
};

const ZoomHUD = /* @__PURE__ */ named(
  "ZoomHUD",
  ({
    className,
    onReset,
    onZoomIn,
    onZoomOut,
    ref,
    zoom,
    ...props
  }: ZoomHUDProps & { ref?: React.Ref<HTMLDivElement> }) => (
    <div
      className={cn(
        "inline-flex items-center gap-1 rounded-sm border border-border bg-background p-1 font-mono",
        className,
      )}
      data-hit-row=""
      ref={ref}
      {...props}
    >
      <Button
        aria-label="Zoom out"
        onClick={onZoomOut}
        size="icon"
        type="button"
        variant="ghost"
      >
        <Minus className="size-4" />
      </Button>
      <div className="min-w-16 px-2 text-center text-xs font-medium tabular-nums text-foreground">
        {Math.round(zoom * 100)}%
      </div>
      <Button
        aria-label="Zoom in"
        onClick={onZoomIn}
        size="icon"
        type="button"
        variant="ghost"
      >
        <Plus className="size-4" />
      </Button>
      <Button
        aria-label="Reset zoom"
        onClick={onReset}
        size="icon"
        type="button"
        variant="ghost"
      >
        <RotateCcw className="size-4" />
      </Button>
    </div>
  ),
);

export { ZoomHUD };
