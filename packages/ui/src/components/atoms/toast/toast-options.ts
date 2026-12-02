import * as React from "react";

import type {
  ToastDismissDetails,
  ToastOptions,
  ToastType,
} from "@ui-sdk/react/toast";

import { clearAnnouncements, type Priority } from "./toast-announcer";
import { closeKindOf, forget, remember } from "./toast-records";
import type {
  ExternalToast,
  ResultContent,
  ToastAppearance,
  ToastButton,
  ToastContent,
  ToastExtras,
  ToastId,
  ToastRecord,
} from "./toast-types";

/**
 * Turns sonner-shaped toast options into ui-sdk's. Both `toast()` and
 * `toast.promise()` build their toasts here.
 */

/** An `ExternalToast` with the id ui-sdk knows the toast by. */
type ResolvedToast = ExternalToast & { sdkId: string };

const DEFAULT_DURATION = 4000;

/** Sonner announced every toast with polite priority, errors included. */
const DEFAULT_PRIORITY = "polite";

let defaultDuration = DEFAULT_DURATION;
let counter = 0;

/** Sets how long toasts show unless they say otherwise. The `Toaster` calls it. */
function setDefaultToastDuration(duration: number | undefined): void {
  defaultDuration = duration ?? DEFAULT_DURATION;
}

function resolveId(id: ToastId | undefined): string {
  return String(id ?? `vllnt-toast-${++counter}`);
}

function resolveContent(content: ToastContent): React.ReactNode {
  return typeof content === "function" ? content() : content;
}

function resolveResult<TValue>(
  content: ResultContent<TValue>,
  value: TValue,
): Promise<React.ReactNode> | React.ReactNode {
  return typeof content === "function" ? content(value) : content;
}

/** A loading toast has no duration: it waits for an update or a dismiss. */
function durationOf(
  type: ToastType,
  duration: number | undefined,
): number | undefined {
  return type === "loading" ? undefined : (duration ?? defaultDuration);
}

/** A button given as `{ label, onClick }`, rather than as your own node. */
function isButton(value: unknown): value is ToastButton {
  return (
    typeof value === "object" &&
    value !== null &&
    !React.isValidElement(value) &&
    "label" in value
  );
}

function toAppearance({
  actionButtonStyle,
  cancelButtonStyle,
  className,
  classNames,
  closeButton,
  descriptionClassName,
  icon,
  style,
  unstyled,
}: ExternalToast): ToastAppearance {
  return {
    actionButtonStyle,
    cancelButtonStyle,
    className,
    classNames,
    closeButton,
    descriptionClassName,
    icon,
    style,
    unstyled,
  };
}

/** What the `Toaster` needs from the options to draw the toast. */
function toExtras(options: ExternalToast): ToastExtras {
  const { action, cancel, invert, richColors } = options;
  return {
    ...toAppearance(options),
    actionNode: isButton(action) ? undefined : action,
    cancelNode: isButton(cancel) ? undefined : cancel,
    invert,
    richColors,
  };
}

function toSdkHandler(button: ToastButton): (event: Event | undefined) => void {
  return (event) => {
    button.onClick(event ?? new Event("click"));
  };
}

/**
 * Passes closes to the callbacks as sonner did: `onAutoClose` when the time
 * runs out, `onDismiss` when a person closes the toast, and neither when the
 * code does with `toast.dismiss()`. Both get the whole toast. Every close
 * also clears the toast's announcer region, which ui-sdk leaves full.
 */
function toOnDismiss(
  sdkId: string,
  record: ToastRecord,
  priority: Priority,
): (details: ToastDismissDetails) => void {
  return (details) => {
    const kind = closeKindOf(sdkId, details.reason);
    if (details.reason === "action" && details.event?.defaultPrevented) {
      details.cancel();
      return;
    }
    forget(sdkId);
    clearAnnouncements(priority);
    if (kind === "auto") {
      record.onAutoClose?.(record);
    } else if (kind === "user") {
      record.onDismiss?.(record);
    }
  };
}

function toSdkButtons({
  action,
  cancel,
}: ExternalToast): Pick<ToastOptions<React.ReactNode>, "action" | "cancel"> {
  return {
    action: isButton(action)
      ? { label: action.label, onAction: toSdkHandler(action) }
      : undefined,
    cancel: isButton(cancel)
      ? { label: cancel.label, onCancel: toSdkHandler(cancel) }
      : undefined,
  };
}

/** Turns the options into ui-sdk's, and records the toast for the history. */
function toSdkOptions(
  type: ToastType,
  title: React.ReactNode,
  { sdkId, ...options }: ResolvedToast,
): ToastOptions<React.ReactNode> {
  const { dismissible, duration, id } = options;
  const priority = options.priority ?? DEFAULT_PRIORITY;
  const description = resolveContent(options.description);
  const record: ToastRecord = {
    ...options,
    description,
    id: id ?? sdkId,
    title,
    type,
  };
  remember(sdkId, record);

  return {
    ...toSdkButtons(options),
    data: toExtras(options),
    description,
    dismissible,
    duration: durationOf(type, duration),
    id: sdkId,
    onDismiss: toOnDismiss(sdkId, record, priority),
    priority,
    title,
    type,
  };
}

export {
  resolveContent,
  resolveId,
  resolveResult,
  setDefaultToastDuration,
  toExtras,
  toSdkOptions,
};
