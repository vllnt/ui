import type { ToastDismissReason } from "@ui-sdk/react/toast";

import type { ToastRecord } from "./toast-types";

/**
 * What the toasts shown so far looked like, for `toast.getHistory()`,
 * `toast.getToasts()` and the `onDismiss` and `onAutoClose` callbacks, which
 * got the whole toast in sonner. ui-sdk hands its callbacks less.
 */

/** Who closed a toast: the clock, a person, or the code. */
type CloseKind = "auto" | "none" | "user";

/** The most toasts the history keeps, newest last. */
const HISTORY_LIMIT = 100;

const history: ToastRecord[] = [];
const showing = new Set<string>();
const closeKinds = new Map<string, CloseKind>();

/** Keeps `record` as the latest state of the toast `sdkId`, and marks it showing. */
function remember(sdkId: string, record: ToastRecord): void {
  const index = history.findIndex((item) => String(item.id) === sdkId);
  if (index === -1) {
    history.push(record);
  } else {
    history[index] = record;
  }
  if (history.length > HISTORY_LIMIT) {
    history.shift();
  }
  showing.add(sdkId);
}

function forget(sdkId: string): void {
  showing.delete(sdkId);
}

/** Every toast shown, oldest first, as it last looked. */
function getHistory(): ToastRecord[] {
  return [...history];
}

/** The toasts that are showing or waiting to show. */
function getToasts(): ToastRecord[] {
  return history.filter((item) => showing.has(String(item.id)));
}

/**
 * Says who closes the toast `sdkId` next, whatever reason ui-sdk reports: a
 * swipe, a toast that outlived a hidden page, or the cancel button. A toast that
 * is already gone keeps no entry, so a late swipe or timer cannot colour the
 * next close of a toast that reuses its id.
 */
function closeAs(sdkId: string, kind: CloseKind): void {
  if (showing.has(sdkId)) {
    closeKinds.set(sdkId, kind);
  }
}

/**
 * Who closed the toast: who `closeAs` named, else from ui-sdk's reason. A
 * person closes it with the close button, a swipe or Escape; the clock with
 * the timer. A close from `toast.dismiss()` or an action press is neither, as
 * in sonner.
 */
function closeKindOf(sdkId: string, reason: ToastDismissReason): CloseKind {
  const forced = closeKinds.get(sdkId);
  closeKinds.delete(sdkId);
  if (forced !== undefined) {
    return forced;
  }
  if (reason === "timeout") {
    return "auto";
  }
  if (reason === "imperative") {
    return "none";
  }
  return reason === "action" ? "none" : "user";
}

export {
  closeAs,
  type CloseKind,
  closeKindOf,
  forget,
  getHistory,
  getToasts,
  remember,
};
