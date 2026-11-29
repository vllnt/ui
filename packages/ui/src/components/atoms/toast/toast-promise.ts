import * as React from "react";

import type { ToastType } from "@ui-sdk/react/toast";

import {
  resolveContent,
  resolveId,
  resolveResult,
  toSdkOptions,
} from "./toast-options";
import { forget } from "./toast-records";
import { queueFor } from "./toast-routing";
import type {
  ExternalToast,
  PromiseData,
  PromiseHandle,
  ResultContent,
  ToastContent,
} from "./toast-types";

/**
 * `toast.promise()`, as sonner had it: loading while the promise runs, then
 * the success or error message in the same toast.
 */

type Presenter = {
  close: () => void;
  present: (
    type: ToastType,
    title: React.ReactNode,
    description: ToastContent,
  ) => void;
};

type Outcomes<TValue> = Pick<
  PromiseData<TValue>,
  "description" | "error" | "success"
>;

type Outcome<TOutcome> = {
  content?: ResultContent<TOutcome>;
  description: ToastContent;
  type: "error" | "success";
  value: TOutcome;
};

/** The status of a `Response` that the server answered with an error, else `undefined`. */
function failedStatus(value: unknown): number | undefined {
  return typeof value === "object" &&
    value !== null &&
    "ok" in value &&
    value.ok === false &&
    "status" in value &&
    typeof value.status === "number"
    ? value.status
    : undefined;
}

/** The description to show while loading and on an error: a function waits for the success. */
function staticDescription<TValue>(
  description: ResultContent<TValue> | undefined,
): ToastContent {
  return typeof description === "function" ? undefined : description;
}

/** Shows the first toast, then updates it. An update that finds the toast closed leaves it closed. */
function presenterFor(
  id: string,
  options: Omit<ExternalToast, "description">,
): Presenter {
  const queue = queueFor(options.position);
  let shown = false;

  return {
    close: () => {
      if (shown) {
        queue.dismiss(id);
      }
    },
    present: (type, title, description) => {
      const next = toSdkOptions(type, title, {
        ...options,
        description,
        sdkId: id,
      });
      if (!shown) {
        queue(next);
        shown = true;
      } else if (!queue.update(id, next)) {
        forget(id);
      }
    },
  };
}

/** Shows the message of an outcome, or closes the toast when it has none. */
async function showOutcome<TOutcome>(
  presenter: Presenter,
  { content, description, type, value }: Outcome<TOutcome>,
): Promise<void> {
  if (content === undefined) {
    presenter.close();
    return;
  }
  presenter.present(type, await resolveResult(content, value), description);
}

function describeSuccess<TValue>(
  description: ResultContent<TValue> | undefined,
  value: TValue,
): Promise<React.ReactNode> | React.ReactNode {
  return typeof description === "function"
    ? resolveResult(description, value)
    : description;
}

/** A React element is the toast, a failed `Response` is an error, anything else a success. */
async function onResolved<TValue>(
  presenter: Presenter,
  { description, error, success }: Outcomes<TValue>,
  value: TValue,
): Promise<void> {
  const status = failedStatus(value);
  if (React.isValidElement(value)) {
    presenter.present("default", value, staticDescription(description));
  } else if (status === undefined) {
    await showOutcome(presenter, {
      content: success,
      description: await describeSuccess(description, value),
      type: "success",
      value,
    });
  } else {
    await showOutcome(presenter, {
      content: error,
      description: staticDescription(description),
      type: "error",
      value: `HTTP error! status: ${status}`,
    });
  }
}

function onRejected<TValue>(
  presenter: Presenter,
  { description, error }: Outcomes<TValue>,
  reason: unknown,
): Promise<void> {
  return showOutcome(presenter, {
    content: error,
    description: staticDescription(description),
    type: "error",
    value: reason,
  });
}

function noopRejection(): void {
  return undefined;
}

/**
 * Shows a toast for a promise. A resolved React element is the toast, and a
 * resolved `Response` that is not `ok` is an error. Without a message for the
 * outcome, the toast closes. Without `loading`, nothing shows until the promise
 * settles.
 */
function promise<TValue>(
  running: (() => Promise<TValue>) | Promise<TValue>,
  data: PromiseData<TValue> = {},
): PromiseHandle<TValue> {
  const started = typeof running === "function" ? running() : running;
  const id = resolveId(data.id);
  const { error, finally: onFinally, loading, success, ...options } = data;
  const presenter = presenterFor(id, options);
  const outcomes = { description: options.description, error, success };

  if (loading !== undefined) {
    presenter.present(
      "loading",
      resolveContent(loading),
      staticDescription(outcomes.description),
    );
  }
  started
    .then(
      (value) => onResolved(presenter, outcomes, value),
      (error_: unknown) => onRejected(presenter, outcomes, error_),
    )
    .finally(() => onFinally?.())
    .catch(noopRejection);

  return { id, unwrap: () => started };
}

export { promise };
