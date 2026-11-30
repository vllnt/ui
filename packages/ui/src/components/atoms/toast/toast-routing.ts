import {
  createToaster,
  toast as sharedQueue,
  type Toaster,
} from "@ui-sdk/react/toast";
import type * as React from "react";

import type { ToastPosition } from "./toast-types";

/**
 * Which queue a toast goes to. ui-sdk places one region per queue, so a toast
 * with its own `position` goes to a queue of its own, and the `Toaster` shows
 * a region for each. Every other toast goes to the shared queue.
 */

type Queue = Toaster<React.ReactNode>;

type PlacedQueue = { position: ToastPosition; queue: Queue };

const placed = new Map<ToastPosition, Queue>();
const listeners = new Set<() => void>();

let snapshot: readonly PlacedQueue[] = [];
let toasterPosition: ToastPosition = "bottom-right";

/** Tells the router where the `Toaster` sits, since its toasts need no queue of their own. */
function setToasterPosition(position: ToastPosition | undefined): void {
  toasterPosition = position ?? "bottom-right";
}

function queueFor(position: ToastPosition | undefined): Queue {
  if (position === undefined || position === toasterPosition) {
    return sharedQueue;
  }
  const known = placed.get(position);
  if (known) {
    return known;
  }
  const created = createToaster();
  placed.set(position, created);
  snapshot = [...placed].map(([at, queue]) => ({ position: at, queue }));
  listeners.forEach((listener) => {
    listener();
  });
  return created;
}

/** The queues of toasts with a position of their own. The same array until a queue joins. */
function placedQueues(): readonly PlacedQueue[] {
  return snapshot;
}

function subscribeToPlacedQueues(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Closes one toast, or every toast, wherever they show. */
function dismissEverywhere(id?: string): void {
  sharedQueue.dismiss(id);
  placed.forEach((queue) => {
    queue.dismiss(id);
  });
}

/** The toasts of every queue, with how long each shows. */
function queuedToasts(): { duration: number; id: string }[] {
  return [sharedQueue, ...placed.values()].flatMap((queue) => queue.toasts());
}

export {
  dismissEverywhere,
  type PlacedQueue,
  placedQueues,
  queuedToasts,
  queueFor,
  setToasterPosition,
  subscribeToPlacedQueues,
};
