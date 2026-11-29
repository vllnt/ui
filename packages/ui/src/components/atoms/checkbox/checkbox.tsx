"use client";

import {
  Checkbox as CheckboxPrimitive,
  CheckboxIndicator,
} from "@ui-sdk/react/checkbox";
import { Check } from "lucide-react";
import type * as React from "react";

import { HIT_AREA_24 } from "../../../lib/hit-area";
import {
  type ElementValue,
  elementValueText,
  type OmittedElementProps,
} from "../../../lib/html-props";
import { named } from "../../../lib/named";
import {
  asChildProps,
  checkedState,
  withDataAttributes,
} from "../../../lib/ui-sdk";
import { cn } from "../../../lib/utils";

type CheckboxProps = Omit<
  React.ComponentProps<typeof CheckboxPrimitive>,
  "children" | "value"
> &
  OmittedElementProps<"button"> & {
    /**
     * Renders the single child element as the checkbox, with the checkbox's
     * props merged in. The check goes inside it when it has no children of its
     * own.
     */
    asChild?: boolean;
    /** Accepted as in 0.3.0; ignored without `asChild`. */
    children?: React.ReactNode;
    ref?: React.Ref<HTMLButtonElement>;
    /** Posted with the form when checked. A number or a list posts as text. */
    value?: ElementValue;
  };

const Checkbox = /* @__PURE__ */ named(
  "Checkbox",
  ({
    asChild,
    children,
    className,
    ref: reference,
    render,
    value,
    ...props
  }: CheckboxProps) => {
    const slot = asChildProps({ asChild, children });

    return (
      <CheckboxPrimitive
        className={cn(
          HIT_AREA_24,
          "peer size-4 shrink-0 rounded border border-input bg-background ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground data-[state=checked]:border-primary",
          className,
        )}
        ref={reference}
        render={withDataAttributes(
          "button",
          checkedState,
          slot.render ?? render,
        )}
        value={elementValueText(value)}
        {...props}
      >
        <CheckboxIndicator
          className="flex items-center justify-center text-current"
          render={withDataAttributes("span", checkedState)}
        >
          <Check className="size-4" />
        </CheckboxIndicator>
      </CheckboxPrimitive>
    );
  },
);

export { Checkbox };
