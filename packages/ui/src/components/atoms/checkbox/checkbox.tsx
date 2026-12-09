"use client";

import { useMemo } from "react";

import {
  Checkbox as CheckboxPrimitive,
  CheckboxIndicator,
  type CheckboxState,
} from "@ui-sdk/react/checkbox";
import { Check } from "lucide-react";
import type * as React from "react";

import { withChoiceHitClip } from "../../../lib/choice-hit-clip";
import {
  type ElementValue,
  elementValueText,
  type OmittedElementProps,
  withButtonAttributes,
} from "../../../lib/html-props";
import { named } from "../../../lib/named";
import {
  asChildProps,
  checkedState,
  useChangeRelay,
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
    /** Posted with the form when checked, and written on the button. A number or a list is text. Defaults to `"on"`. */
    value?: ElementValue;
  };

/**
 * Stops Enter on the checkbox, as in 0.3.0. ui-sdk answers Enter by submitting
 * the form around it, and skips a key that a handler has already stopped. The
 * app's own `onKeyDown` hears the key first.
 */
function ignoreEnter(
  onKeyDown: React.KeyboardEventHandler<HTMLButtonElement> | undefined,
): React.KeyboardEventHandler<HTMLButtonElement> {
  return (event) => {
    onKeyDown?.(event);
    if (event.key === "Enter") {
      event.preventDefault();
    }
  };
}

const Checkbox = /* @__PURE__ */ named(
  "Checkbox",
  ({
    asChild,
    children,
    className,
    onClick,
    onKeyDown,
    ref: reference,
    render,
    value,
    ...props
  }: CheckboxProps) => {
    const slot = asChildProps({ asChild, children });
    const text = elementValueText(value);
    const { handleClick, setControl } = useChangeRelay(reference, onClick);
    const setChoice = useMemo(
      () => withChoiceHitClip(setControl),
      [setControl],
    );

    return (
      <CheckboxPrimitive
        className={cn(
          "ui-hit-area-choice peer size-4 shrink-0 rounded border border-input bg-background ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground data-[state=checked]:border-primary",
          className,
        )}
        onClick={handleClick}
        onKeyDown={ignoreEnter(onKeyDown)}
        ref={setChoice}
        render={withButtonAttributes<CheckboxState>(
          { value: text ?? "on" },
          withDataAttributes<CheckboxState>(
            "button",
            checkedState,
            slot.render ?? render,
          ),
        )}
        value={text}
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
