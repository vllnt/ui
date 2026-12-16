import type { ToastType } from "@ui-sdk/react/toast";
import type * as React from "react";

import {
  resolveContent,
  resolveId,
  toExtras,
  toSdkOptions,
} from "./toast-options";
import { promise } from "./toast-promise";
import { getHistory, getToasts } from "./toast-records";
import { dismissEverywhere, queueFor } from "./toast-routing";
import type {
  ExternalToast,
  ToastContent,
  ToastExtras,
  ToastId,
} from "./toast-types";

/**
 * The imperative `toast()` API, re-exported by the components barrel. It keeps
 * the call shape of sonner, which it replaces, on top of ui-sdk's toast.
 *
 * This module holds the toast queue. `Toaster` mounts `ToasterRegion`
 * synchronously. Toasts fired before it mounts wait in the queue.
 */

function show(
  type: ToastType,
  title: ToastContent,
  options: ExternalToast = {},
): ToastId {
  const id = resolveId(options.id);
  queueFor(options.position)(
    toSdkOptions(type, resolveContent(title), { ...options, sdkId: id }),
  );
  return options.id ?? id;
}

function typed(
  type: ToastType,
): (title: ToastContent, options?: ExternalToast) => ToastId {
  return (title, options) => show(type, title, options);
}

function custom(
  render: (id: ToastId) => React.ReactNode,
  options: ExternalToast = {},
): ToastId {
  const id = resolveId(options.id);
  queueFor(options.position)({
    ...toSdkOptions("default", render(id), { ...options, sdkId: id }),
    data: { ...toExtras(options), custom: true } satisfies ToastExtras,
  });
  return options.id ?? id;
}

function dismiss(id?: ToastId): ToastId | undefined {
  dismissEverywhere(id === undefined ? undefined : String(id));
  return id;
}

const toast = /* @__PURE__ */ Object.assign(/* @__PURE__ */ typed("default"), {
  custom,
  dismiss,
  error: /* @__PURE__ */ typed("error"),
  getHistory,
  getToasts,
  info: /* @__PURE__ */ typed("info"),
  loading: /* @__PURE__ */ typed("loading"),
  message: /* @__PURE__ */ typed("default"),
  promise,
  success: /* @__PURE__ */ typed("success"),
  warning: /* @__PURE__ */ typed("warning"),
});

export { toast };
