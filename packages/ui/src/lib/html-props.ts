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
