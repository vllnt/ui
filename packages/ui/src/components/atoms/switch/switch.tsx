"use client";

import {
  Switch as SwitchPrimitive,
  type SwitchState,
  SwitchThumb,
} from "@ui-sdk/react/switch";
import type * as React from "react";

import { HIT_AREA_24 } from "../../../lib/hit-area";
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

type SwitchProps = Omit<
  React.ComponentProps<typeof SwitchPrimitive>,
  "children" | "value"
> &
  OmittedElementProps<"button"> & {
    /**
     * Renders the single child element as the switch, with the switch's props
     * merged in. The thumb goes inside it when it has no children of its own.
     */
    asChild?: boolean;
    /** Accepted as in 0.3.0; ignored without `asChild`. */
    children?: React.ReactNode;
    ref?: React.Ref<HTMLButtonElement>;
    /** Posted with the form when on, and written on the button. A number or a list is text. Defaults to `"on"`. */
    value?: ElementValue;
  };

/**
 * Makes Enter flip the switch and never submit its form, as in 0.3.0, where
 * the browser pressed the button. ui-sdk answers Enter by submitting the form
 * and does not press. A child that is not a button did nothing on Enter then,
 * and does nothing now. The app's own `onKeyDown` hears the key first and can
 * stop it.
 */
function pressOnEnter(
  onKeyDown: React.KeyboardEventHandler<HTMLButtonElement> | undefined,
): React.KeyboardEventHandler<HTMLButtonElement> {
  return (event) => {
    onKeyDown?.(event);
    if (event.key !== "Enter" || event.defaultPrevented) {
      return;
    }
    event.preventDefault();
    if (event.currentTarget instanceof HTMLButtonElement) {
      event.currentTarget.click();
    }
  };
}

const Switch = /* @__PURE__ */ named(
  "Switch",
  ({
    asChild,
    children,
    className,
    onClick,
    onKeyDown,
    ref,
    render,
    value,
    ...props
  }: SwitchProps) => {
    const slot = asChildProps({ asChild, children });
    const text = elementValueText(value);
    const { handleClick, setControl } = useChangeRelay(ref, onClick);

    return (
      <SwitchPrimitive
        className={cn(
          HIT_AREA_24,
          "peer inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=unchecked]:bg-input forced-colors:border-[color:ButtonText] forced-colors:data-[state=checked]:bg-[color:Highlight] forced-colors:data-[state=unchecked]:bg-[color:Canvas]",
          className,
        )}
        onClick={handleClick}
        onKeyDown={pressOnEnter(onKeyDown)}
        ref={setControl}
        render={withButtonAttributes<SwitchState>(
          { value: text ?? "on" },
          withDataAttributes<SwitchState>(
            "button",
            checkedState,
            slot.render ?? render,
          ),
        )}
        value={text}
        {...props}
      >
        <SwitchThumb
          className="pointer-events-none block size-4 rounded-full bg-background shadow-lg ring-0 transition-transform data-[state=checked]:translate-x-4 data-[state=unchecked]:translate-x-0 forced-colors:bg-[color:ButtonText] forced-colors:data-[state=checked]:bg-[color:HighlightText]"
          render={withDataAttributes("span", checkedState)}
        />
      </SwitchPrimitive>
    );
  },
);

export { Switch };
