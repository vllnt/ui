"use client";

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import { renderElement, type RenderProp } from "@ui-sdk/react/primitive";
import {
  Radio,
  RadioGroup as RadioGroupPrimitive,
  RadioIndicator,
  type RadioState,
} from "@ui-sdk/react/radio";
import { Circle } from "lucide-react";
import type * as React from "react";

import { asChildRoot } from "../../../lib/as-child-root";
import { withChoiceHitClip } from "../../../lib/choice-hit-clip";
import type { OmittedElementProps } from "../../../lib/html-props";
import { named } from "../../../lib/named";
import {
  asChildProps,
  checkedState,
  useChangeRelay,
  withDataAttributes,
} from "../../../lib/ui-sdk";
import { cn } from "../../../lib/utils";

type RadioGroupProps = Omit<
  React.ComponentProps<typeof RadioGroupPrimitive>,
  "children" | "defaultValue" | "onValueChange" | "value"
> &
  OmittedElementProps<"div"> & {
    /** Renders the single child element as the group, with the group's props merged in. */
    asChild?: boolean;
    children?: React.ReactNode;
    defaultValue?: string;
    onValueChange?: (value: string) => void;
    /** Names the layout for assistive tech and styling. Arrow keys move along both axes. */
    orientation?: "horizontal" | "vertical";
    ref?: React.Ref<HTMLDivElement>;
    value?: string;
  };

/** Lets an item with `required` make its group required, as in Radix. */
const ItemRequiredContext = /* @__PURE__ */ createContext<
  (() => () => void) | null
>(null);

const RadioGroup = /* @__PURE__ */ named(
  "RadioGroup",
  ({
    asChild,
    children,
    className,
    onValueChange,
    orientation,
    ref,
    render,
    required,
    ...props
  }: RadioGroupProps) => {
    const root = asChildRoot(asChild, children);
    const [requiredItems, setRequiredItems] = useState(0);
    const registerRequiredItem = useCallback(() => {
      setRequiredItems((count) => count + 1);
      return () => {
        setRequiredItems((count) => count - 1);
      };
    }, []);

    return (
      <ItemRequiredContext value={registerRequiredItem}>
        <RadioGroupPrimitive
          aria-orientation={orientation}
          className={cn("grid gap-2", className)}
          data-orientation={orientation}
          onValueChange={(value) => {
            onValueChange?.(value ?? "");
          }}
          ref={ref}
          render={root.render ?? render}
          required={required || requiredItems > 0}
          {...props}
        >
          {root.content}
        </RadioGroupPrimitive>
      </ItemRequiredContext>
    );
  },
);

type RadioGroupItemProps = Omit<
  React.ComponentProps<typeof Radio>,
  "children"
> &
  Pick<OmittedElementProps<"button">, "onSelect"> & {
    /**
     * Renders the single child element as the item, with the item's props
     * merged in. The dot goes inside it when it has no children of its own.
     */
    asChild?: boolean;
    /** Accepted and ignored: the group's `value` decides the checked item. */
    checked?: boolean;
    /** Accepted as in 0.3.0; ignored without `asChild`. */
    children?: React.ReactNode;
    ref?: React.Ref<HTMLButtonElement>;
    /** Makes the whole group required in a form, as the group's own `required` does. */
    required?: boolean;
  };

/**
 * Adds what ui-sdk leaves to the group: it marks an item of a disabled group
 * with `aria-disabled` alone, while the styles (`disabled:opacity-50`) and
 * Radix use the native attribute. It also writes the item's `value` on the
 * button, as Radix did.
 */
function itemRender(
  value: string,
  inner?: RenderProp<RadioState>,
): RenderProp<RadioState> {
  return (props, state) =>
    renderElement(
      "button",
      {
        ...props,
        ...checkedState(state),
        ...(state.disabled ? { disabled: true } : {}),
        value,
      },
      inner,
      state,
    );
}

/**
 * Stops Enter on an item, as in 0.3.0. ui-sdk answers Enter by submitting the
 * form around it, and skips a key that a handler has already stopped. The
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

const RadioGroupItem = /* @__PURE__ */ named(
  "RadioGroupItem",
  ({
    asChild,
    checked: _checked,
    children,
    className,
    onClick,
    onKeyDown,
    ref,
    render,
    required,
    value,
    ...props
  }: RadioGroupItemProps) => {
    const slot = asChildProps({ asChild, children });
    const registerRequired = use(ItemRequiredContext);
    const { handleClick, setControl } = useChangeRelay(ref, onClick);
    const setChoice = useMemo(
      () => withChoiceHitClip(setControl),
      [setControl],
    );

    useEffect(
      () => (required ? registerRequired?.() : undefined),
      [registerRequired, required],
    );

    return (
      <Radio
        className={cn(
          "ui-hit-area-choice aspect-square size-4 rounded-full border border-primary text-primary ring-offset-background focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
        onClick={handleClick}
        onKeyDown={ignoreEnter(onKeyDown)}
        ref={setChoice}
        render={itemRender(value, slot.render ?? render)}
        value={value}
        {...props}
      >
        <RadioIndicator
          className="flex items-center justify-center"
          render={withDataAttributes("span", checkedState)}
        >
          <Circle className="size-2.5 fill-current text-current" />
        </RadioIndicator>
      </Radio>
    );
  },
);

export { RadioGroup, RadioGroupItem };
