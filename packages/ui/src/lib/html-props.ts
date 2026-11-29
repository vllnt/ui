import { renderElement, type RenderProp } from "@ui-sdk/react/primitive";
import type * as React from "react";

/**
 * The element props ui-sdk's part types leave out although the element still
 * takes them: `defaultValue`, `onChange` and `onSelect`. 0.3.0 typed its parts
 * from the element, so apps pass them. They reach the element as given.
 */
export type OmittedElementProps<TTag extends "button" | "div" | "li" | "nav"> =
  Pick<
    React.ComponentPropsWithoutRef<TTag>,
    "defaultValue" | "onChange" | "onSelect"
  >;

/** What a `value` attribute takes on a button or input, as in 0.3.0. */
export type ElementValue = React.ComponentPropsWithoutRef<"button">["value"];

/** The submitted text of a `value` that may be a number or a list: `String(value)`, as the DOM reads it. */
export function elementValueText(value: ElementValue): string | undefined {
  return value === undefined ? undefined : String(value);
}

/** The button attributes ui-sdk keeps off a toggle's element. */
type ButtonAttributes = {
  type?: React.ComponentPropsWithoutRef<"button">["type"];
  value?: string;
};

/**
 * A `render` function that writes the `type` and `value` of a toggle's button.
 * ui-sdk fixes the type to `"button"` so a toggle never submits a form by
 * itself, and keeps `value` as the toggle's key without writing it. 0.3.0 let
 * an app pass `type="submit"` and set the button's `value`; this keeps that
 * working. Attributes left undefined are not written.
 */
export function withButtonAttributes<TState>(
  { type, value }: ButtonAttributes,
  render?: RenderProp<TState>,
): RenderProp<TState> {
  return (props, state) =>
    renderElement(
      "button",
      {
        ...props,
        ...(type === undefined ? {} : { type }),
        ...(value === undefined ? {} : { value }),
      },
      render,
      state,
    );
}
