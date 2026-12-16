"use client";

import { Label as LabelPrimitive } from "@ui-sdk/react/label";
import type * as React from "react";

import { named } from "../../../lib/named";
import { asChildProps } from "../../../lib/ui-sdk";
import { cn } from "../../../lib/utils";
import { cva, type VariantProps } from "../../../lib/variants";

const labelVariants = /* @__PURE__ */ cva(
  "text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70",
);

const Label = /* @__PURE__ */ named(
  "Label",
  ({
    asChild,
    children,
    className,
    onMouseDown,
    ref,
    render,
    ...props
  }: React.ComponentProps<typeof LabelPrimitive> &
    VariantProps<typeof labelVariants> & {
      /** Renders the single child element as the label, with the label's props merged in. */
      asChild?: boolean;
      ref?: React.Ref<HTMLLabelElement>;
    }) => {
    const slot = asChildProps({ asChild, children });

    return (
      <LabelPrimitive
        className={cn(labelVariants(), className)}
        onMouseDown={(event: React.MouseEvent<HTMLLabelElement>) => {
          onMouseDown?.(event);
          // A double click on the text must not select it, unless it hit a control inside.
          if (
            !event.defaultPrevented &&
            event.detail > 1 &&
            !(event.target as Element).closest(
              "button, input, select, textarea",
            )
          ) {
            event.preventDefault();
          }
        }}
        ref={ref}
        render={slot.render ?? render}
        {...props}
      >
        {slot.children}
      </LabelPrimitive>
    );
  },
);

export { Label };
