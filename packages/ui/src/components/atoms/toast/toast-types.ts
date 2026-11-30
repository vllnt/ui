import type { ToastType } from "@ui-sdk/react/toast";
import type * as React from "react";

/**
 * The types of the `toast()` API. They mirror the names and shapes of sonner,
 * which 0.3.0 wrapped, so code written against sonner's types keeps compiling.
 */

type ToastContent = (() => React.ReactNode) | React.ReactNode;
type ResultContent<TValue> =
  | ((value: TValue) => Promise<React.ReactNode> | React.ReactNode)
  | ToastContent;
type ToastId = number | string;

type ToastPosition =
  | "bottom-center"
  | "bottom-left"
  | "bottom-right"
  | "top-center"
  | "top-left"
  | "top-right";

/** What a button's `onClick` gets: the native event, which a React mouse event also satisfies. */
type ToastEvent = Pick<
  Event,
  | "currentTarget"
  | "defaultPrevented"
  | "preventDefault"
  | "stopPropagation"
  | "target"
  | "timeStamp"
  | "type"
>;

/**
 * A button of a toast. Methods, not properties, so a handler typed with
 * React's mouse event, as sonner's was, still fits.
 */
type ToastButton = {
  /** Style for this button alone. */
  actionButtonStyle?: React.CSSProperties;
  label: React.ReactNode;
  /** Runs on a press of the button. `event.preventDefault()` on an action keeps the toast open. */
  onClick(event: ToastEvent): void;
};

type ToastClassNames = Partial<
  Record<
    | "actionButton"
    | "cancelButton"
    | "closeButton"
    | "content"
    | "default"
    | "description"
    | "error"
    | "icon"
    | "info"
    | "loader"
    | "loading"
    | "success"
    | "title"
    | "toast"
    | "warning",
    string
  >
>;

/** How a toast looks. Also the shape of the `Toaster`'s `toastOptions`. */
type ToastAppearance = {
  actionButtonStyle?: React.CSSProperties;
  cancelButtonStyle?: React.CSSProperties;
  className?: string;
  classNames?: ToastClassNames;
  closeButton?: boolean;
  descriptionClassName?: string;
  icon?: React.ReactNode;
  style?: React.CSSProperties;
  /** Drops the toast's own colors, border, padding and buttons, so `classNames` style it alone. */
  unstyled?: boolean;
};

type ExternalToast = ToastAppearance & {
  /** A button, or your own node in its place. */
  action?: React.ReactNode | ToastButton;
  /** A button that dismisses the toast, or your own node in its place. */
  cancel?: React.ReactNode | ToastButton;
  description?: ToastContent;
  dismissible?: boolean;
  /** How long it shows, in ms. `Infinity` keeps it until dismissed. */
  duration?: number;
  id?: ToastId;
  /** Swaps the colors of the toast: dark on a light page, light on a dark one. */
  invert?: boolean;
  /** Runs when the toast's time runs out. */
  onAutoClose?(toast: ToastRecord): void;
  /** Runs when a person closes the toast: close button, swipe or Escape. `toast.dismiss()` does not run it. */
  onDismiss?(toast: ToastRecord): void;
  /** Which `Toaster` corner shows it, instead of the `Toaster`'s `position`. */
  position?: ToastPosition;
  /** How screen readers announce it: `polite` for every type, errors included, unless you set `assertive`. */
  priority?: "assertive" | "polite";
  /** Colors this toast by its type. */
  richColors?: boolean;
};

/** A toast as `getHistory()`, `getToasts()` and the close callbacks report it. */
type ToastRecord = ExternalToast & {
  id: ToastId;
  title?: ToastContent;
  /** Sonner's types list `action` and `normal` too: a callback typed with sonner's `ToastT` needs them to fit. ui-sdk never reports them. */
  type?: "action" | "normal" | ToastType;
};

type PromiseData<TValue> = Omit<ExternalToast, "description"> & {
  /** Under the title. A function gets the settled value, or the error if the promise fails, so its argument is `unknown`. */
  description?: ResultContent<unknown>;
  error?: ResultContent<unknown>;
  /** Runs once the promise settles. */
  finally?: () => Promise<void> | void;
  /** Without it no toast shows while the promise runs. */
  loading?: ToastContent;
  success?: ResultContent<TValue>;
};

type PromiseHandle<TValue> = {
  id: string;
  /** The promise's own result: it resolves or rejects as the promise does. */
  unwrap: () => Promise<TValue>;
};

/** What the `Toaster` reads from a toast's `data`. */
type ToastExtras = ToastAppearance & {
  /** Your own node in place of the action button. */
  actionNode?: React.ReactNode;
  /** Your own node in place of the cancel button. */
  cancelNode?: React.ReactNode;
  custom?: boolean;
  invert?: boolean;
  richColors?: boolean;
};

export type {
  ExternalToast,
  PromiseData,
  PromiseHandle,
  ResultContent,
  ToastAppearance,
  ToastButton,
  ToastClassNames,
  ToastContent,
  ToastEvent,
  ToastExtras,
  ToastId,
  ToastPosition,
  ToastRecord,
};
