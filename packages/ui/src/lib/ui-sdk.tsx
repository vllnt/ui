import * as React from "react";

import {
  mergeProps,
  renderElement,
  type RenderProp,
} from "@ui-sdk/react/primitive";

import { guardElement } from "./web-platform";

/** Radix's `asChild`: render the single child as the part's element. */
type AsChildProps = { asChild?: boolean };

/** A ui-sdk part's props with a plain string `className`, as Radix had. */
type NarrowPartProps<Props> = Omit<
  Props,
  "children" | "className" | "render"
> & {
  children?: React.ReactNode;
  className?: string;
};

/**
 * The HTML button props ui-sdk's trigger parts leave out and Radix's triggers
 * took: `onChange` hears a change inside an `asChild` child, `value` is the
 * button's attribute, and React ignores `defaultValue` on a button.
 */
type ButtonValueProps = Pick<
  React.ComponentPropsWithoutRef<"button">,
  "defaultValue" | "onChange" | "value"
>;

type DataAttributes = Record<
  `aria-${string}` | `data-${string}`,
  string | undefined
>;

type SlotProps = React.HTMLAttributes<HTMLElement> & {
  children?: React.ReactNode;
  ref?: React.Ref<HTMLElement>;
};

/**
 * Renders its single child element with the slot's props merged in: the
 * `asChild` pattern. The child's props win; class names, styles and refs
 * combine, and the child's event handler runs before the slot's.
 */
function Slot({ children, ref, ...props }: SlotProps) {
  if (!React.isValidElement<Record<string, unknown>>(children)) {
    return null;
  }

  return React.cloneElement(
    children,
    mergeProps(props, ref ? { ref } : {}, children.props),
  );
}
Slot.displayName = "Slot";

/**
 * Maps the `asChild` prop onto a ui-sdk part: with `asChild`, the single child
 * element becomes the part's `render` element and takes the part's props.
 */
function asChildProps<Children>({
  asChild,
  children,
}: {
  asChild?: boolean;
  children?: Children;
}): {
  children?: Children;
  render?: React.ReactElement<Record<string, unknown>>;
} {
  return asChild && React.isValidElement<Record<string, unknown>>(children)
    ? { render: children }
    : { children };
}

/**
 * A `render` function that adds the data attributes a part's state maps to,
 * such as the `data-state` values Radix emitted, so selectors written against
 * them keep matching. `render` is the caller's own element or function, if any.
 * The element also gets the browser APIs ui-sdk reads when its environment
 * lacks them, like jsdom (see `guardElement`). The result always takes the
 * function form of a `RenderProp`, so a caller can call it.
 */
function withDataAttributes<State>(
  tag: string,
  attributes: (state: State) => DataAttributes,
  render?: RenderProp<State>,
): Extract<RenderProp<State>, (...parameters: never[]) => unknown> {
  return (props, state) =>
    renderElement(
      tag,
      {
        ...props,
        ...attributes(state),
        ref: mergeProps({ ref: props.ref }, { ref: guardElement }).ref,
      },
      render,
      state,
    );
}

/**
 * Runs a Radix-style auto-focus handler with a cancelable event dispatched on
 * the content, as Radix's focus scope did, so `event.currentTarget` is the
 * content element. Returns whether the handler called `preventDefault()`.
 */
function autoFocusEvent(
  handler: ((event: Event) => void) | undefined,
  content: HTMLElement | null,
) {
  const event = new Event("vllnt.autoFocus", { cancelable: true });
  if (!handler) {
    return false;
  }
  if (!content) {
    handler(event);
    return event.defaultPrevented;
  }
  content.addEventListener(event.type, handler, { once: true });
  content.dispatchEvent(event);
  return event.defaultPrevented;
}

function activeHTMLElement(): HTMLElement | undefined {
  const active = document.activeElement;
  return active instanceof HTMLElement ? active : undefined;
}

const TABBABLE =
  'input:not([type="hidden"]), select, textarea, button, [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';

/**
 * The `initialFocus` of a dialog-like popup, matching Radix's focus scope:
 * focus stays put when already inside the content, otherwise the first
 * tabbable element that isn't a link takes it, and an input's text is
 * selected. `onOpenAutoFocus` gets a cancelable event first; calling
 * `preventDefault()` keeps focus where the handler put it. `getTarget` names
 * the element that takes focus instead, as the alert dialog's cancel button
 * does; the event still goes to the content.
 */
function openAutoFocus(
  getContent: () => HTMLElement | null,
  onOpenAutoFocus?: (event: Event) => void,
  getTarget?: () => HTMLElement | null | undefined,
): () => HTMLElement | undefined {
  return () => {
    const content = getContent();
    if (autoFocusEvent(onOpenAutoFocus, content)) {
      return activeHTMLElement();
    }
    const preferred = getTarget?.();
    if (preferred) {
      return preferred;
    }
    const active = activeHTMLElement();
    if (!content || (active && content.contains(active))) {
      return active;
    }
    const target = [...content.querySelectorAll<HTMLElement>(TABBABLE)].find(
      (element) =>
        element.tabIndex >= 0 &&
        !element.matches(":disabled") &&
        element.getClientRects().length > 0,
    );
    if (target instanceof HTMLInputElement) {
      queueMicrotask(() => {
        target.select();
      });
    }
    return target ?? content;
  };
}

/**
 * Adapts a Radix-style `onCloseAutoFocus` handler to a ui-sdk `finalFocus`
 * function. The handler gets a cancelable event; when it calls
 * `preventDefault()`, focus stays where the handler put it instead of
 * returning to the trigger.
 */
function closeAutoFocus(
  onCloseAutoFocus: ((event: Event) => void) | undefined,
  getContent?: () => HTMLElement | null,
): (() => HTMLElement | undefined) | undefined {
  if (!onCloseAutoFocus) {
    return undefined;
  }

  return () =>
    autoFocusEvent(onCloseAutoFocus, getContent?.() ?? null)
      ? activeHTMLElement()
      : undefined;
}

function assignRef<T>(ref: React.Ref<T> | undefined, element: null | T) {
  if (typeof ref === "function") {
    ref(element);
  } else if (ref) {
    ref.current = element;
  }
}

/**
 * Keeps the element a part renders in a ref, for callbacks that read it when
 * they run (an `initialFocus` function), and still passes it to the caller's
 * `ref`. It never re-renders, so prefer it to `useElementRef` unless an effect
 * or the render itself must react to the element.
 */
function useLazyElementRef<T>(
  ref?: React.Ref<T>,
): readonly [React.RefObject<null | T>, React.RefCallback<T>] {
  const element = React.useRef<null | T>(null);
  const callback = React.useCallback(
    (node: null | T) => {
      element.current = node;
      assignRef(ref, node);
    },
    [ref],
  );
  return [element, callback] as const;
}

/**
 * Tracks the element a part renders, for wrappers that need it (focus,
 * anchoring), and still passes it to the caller's `ref`. It re-renders once
 * the element mounts, so an effect can react to it; for a callback that reads
 * the element later, use `useLazyElementRef`.
 */
function useElementRef<T>(
  ref: React.Ref<T> | undefined,
): readonly [null | T, React.RefCallback<T>] {
  const [element, setElement] = React.useState<null | T>(null);
  const callback = React.useCallback(
    (node: null | T) => {
      setElement(node);
      assignRef(ref, node);
    },
    [ref],
  );
  return [element, callback] as const;
}

/**
 * Tells React's `onChange` that a checkbox or radio input changed. React hears
 * such a change as a `click` and nothing else, and then it needs the value it
 * tracked to be stale. ui-sdk keeps that value fresh, so write the old state
 * back through the input, then the new one where React does not look.
 */
function relayChange(input: HTMLInputElement, bubbles: boolean) {
  const setChecked = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "checked",
  )?.set;
  if (!setChecked) {
    return;
  }
  const { checked } = input;
  input.checked = !checked;
  setChecked.call(input, checked);
  input.dispatchEvent(new Event("click", { bubbles }));
}

/** Elements a form control can label; ui-sdk handles a click on any other one itself. */
const LABELABLE = "button, input, meter, output, progress, select, textarea";

/**
 * The hidden form input of a control, its next sibling, or `null`. A labelable
 * control has one that ui-sdk leaves alone; ui-sdk toggles any other `asChild`
 * element on a click on the input, so a repeat there would toggle twice.
 */
function hiddenInput(control: Element | null): HTMLInputElement | null {
  const input = control?.matches(LABELABLE) ? control.nextElementSibling : null;
  return input instanceof HTMLInputElement ? input : null;
}

/** Whether a click on the input changes it: a radio that is already checked stays checked. */
function changesOnClick(input: HTMLInputElement): boolean {
  return input.type !== "radio" || !input.checked;
}

/**
 * Makes a change the user makes in a `Switch`, `Checkbox` or `RadioGroupItem`
 * inside a form reach `onChange` on a parent or the form, as it did with Radix.
 * ui-sdk fires a native `change` on the control's hidden form input, which
 * React's `onChange` does not hear for a checkbox or radio; this repeats it as
 * the `click` React does.
 *
 * Like Radix, it lets a parent hear one click per change, not two: the control
 * stops its own click from rising and the repeat rises in its place. A click on
 * a radio that is already checked changes nothing, so the parent hears none. If
 * the caller's `onClick` has stopped the click, the repeat for that click's
 * change stays down too; a change no click caused, such as an arrow key in a
 * radio group, rises as usual. Outside a form it repeats nothing and the click
 * rises as usual.
 *
 * Attach `setControl` as the `ref` and `handleClick` as the `onClick` of the
 * control, whose hidden input is its next sibling. Both pass the caller's `ref`
 * and `onClick` on.
 */
function useChangeRelay<T extends HTMLElement>(
  ref: React.Ref<T> | undefined,
  onClick: React.MouseEventHandler<T> | undefined,
): {
  handleClick: React.MouseEventHandler<T>;
  setControl: React.RefCallback<T>;
} {
  const stopped = React.useRef(false);
  const setControl = React.useCallback(
    (control: null | T) => {
      assignRef(ref, control);
      const input = hiddenInput(control);
      if (!input) {
        return () => {
          assignRef(ref, null);
        };
      }
      const relay = () => {
        const bubbles = !stopped.current;
        stopped.current = false;
        if (input.form !== null) {
          relayChange(input, bubbles);
        }
      };
      input.addEventListener("change", relay);
      return () => {
        input.removeEventListener("change", relay);
        assignRef(ref, null);
      };
    },
    [ref],
  );
  const handleClick = React.useCallback(
    (event: React.MouseEvent<T>) => {
      onClick?.(event);
      const input = hiddenInput(event.currentTarget);
      if (!input?.form) {
        return;
      }
      const callerStopped = event.isPropagationStopped();
      stopped.current = callerStopped && changesOnClick(input);
      if (!callerStopped) {
        event.stopPropagation();
      }
    },
    [onClick],
  );
  return { handleClick, setControl };
}

const openState = (state: { open: boolean }): DataAttributes => ({
  "data-state": state.open ? "open" : "closed",
});

const checkedState = (state: {
  checked: boolean;
  indeterminate?: boolean;
}): DataAttributes => ({
  "data-state": state.indeterminate
    ? "indeterminate"
    : state.checked
      ? "checked"
      : "unchecked",
});

export {
  activeHTMLElement,
  type AsChildProps,
  asChildProps,
  assignRef,
  autoFocusEvent,
  type ButtonValueProps,
  checkedState,
  closeAutoFocus,
  type DataAttributes,
  type NarrowPartProps,
  openAutoFocus,
  openState,
  Slot,
  useChangeRelay,
  useElementRef,
  useLazyElementRef,
  withDataAttributes,
};
