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

/** The button attributes ui-sdk keeps off a part's element. */
type ButtonAttributes = {
  value?: string;
};

/**
 * A `render` function that writes the `value` of a part's button. ui-sdk keeps
 * `value` as the part's key without writing it on the element; 0.3.0 wrote it,
 * so apps read it back from the DOM. An undefined value is not written.
 */
export function withButtonAttributes<TState>(
  { value }: ButtonAttributes,
  render?: RenderProp<TState>,
): RenderProp<TState> {
  return (props, state) =>
    renderElement(
      "button",
      { ...props, ...(value === undefined ? {} : { value }) },
      render,
      state,
    );
}
