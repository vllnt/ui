import type { ReactNode } from "react";

import { FOCUS_RING } from "../../../lib/focus-ring";
import { named } from "../../../lib/named";
import { cn } from "../../../lib/utils";

export type ObjectHandleProps = Omit<
  React.ComponentPropsWithoutRef<"button">,
  "type"
> & {
  hint?: ReactNode;
  label?: ReactNode;
};

const ObjectHandle = /* @__PURE__ */ named(
  "ObjectHandle",
  ({
    className,
    hint,
    label = "Move",
    ref,
    ...props
  }: ObjectHandleProps & { ref?: React.Ref<HTMLButtonElement> }) => (
    <button
      className={cn(
        "inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/85 px-3 py-1.5 text-xs font-medium text-muted-foreground shadow-sm transition-colors hover:border-border hover:text-foreground",
        FOCUS_RING,
        className,
      )}
      ref={ref}
      type="button"
      {...props}
    >
      <span
        aria-hidden="true"
        className="grid grid-cols-2 gap-0.5 text-[8px] leading-none"
      >
        <span>•</span>
        <span>•</span>
        <span>•</span>
        <span>•</span>
      </span>
      <span>{label}</span>
      {hint ? <span className="text-muted-foreground">{hint}</span> : null}
    </button>
  ),
);

export { ObjectHandle };
