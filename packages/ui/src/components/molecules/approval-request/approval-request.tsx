"use client";

import * as React from "react";

import { named } from "../../../lib/named";
import { cn } from "../../../lib/utils";
import { cva } from "../../../lib/variants";
import { Badge } from "../../atoms/badge/badge";
import { Button } from "../../atoms/button/button";
import { Checkbox } from "../../atoms/checkbox/checkbox";
import { Label } from "../../atoms/label/label";

/** How much damage the requested action can do if it goes wrong. */
export type ApprovalRequestRisk = "high" | "low" | "medium";

/** Where the request stands. A `pending` request takes a decision; the others are final. */
export type ApprovalRequestStatus =
  | "approved"
  | "denied"
  | "expired"
  | "pending";

type Json =
  | boolean
  | null
  | number
  | readonly Json[]
  | string
  | { readonly [key: string]: Json };

type Decision =
  | { action: "approve" | "cancel" | "deny"; reason?: string }
  | { action: "edit"; input: Json }
  | { action: "retry" };

type StatusWord = "cancelled" | "edited" | "retried" | ApprovalRequestStatus;

const acknowledgedStatuses = {
  approve: "approved",
  cancel: "cancelled",
  deny: "denied",
  edit: "edited",
  retry: "retried",
} satisfies Record<string, StatusWord>;

/**
 * Surface treatment. It changes the look and nothing else: the host supplies
 * any Dialog, overlay or positioning.
 */
export type ApprovalRequestPlacement = "dialog" | "hud" | "inline";

/** Optional "remember my choice" checkbox shown while the request is pending. */
export type ApprovalRequestRemember = {
  /** Controlled value. Leave it out to let the checkbox keep its own state. */
  checked?: boolean;
  /** Visible text next to the checkbox. A blank value shows `Remember my choice`. */
  label: string;
  /** Called with the new value when the user toggles the checkbox. */
  onCheckedChange?: (checked: boolean) => void;
};

/**
 * Visible words. Every key is optional: a missing or blank entry falls back to
 * the English default, so a risk or status is never shown without a word.
 */
export type ApprovalRequestLabels = {
  /** Text of the approve button. Default `Approve`. */
  approve?: string;
  /** Text of the deny button. Default `Deny`. */
  deny?: string;
  /** Risk words. Defaults `Low risk`, `Medium risk`, `High risk`. */
  risk?: Partial<Record<ApprovalRequestRisk, string>>;
  /** Status words, including acknowledgement labels for cancel, edit and retry. */
  status?: Partial<Record<StatusWord, string>>;
};

export type ApprovalRequestProps = Omit<
  React.ComponentPropsWithoutRef<"fieldset">,
  "children" | "title"
> & {
  /** Host-confirmed decision for this interrupt. It must match any submitted decision. */
  acknowledgement?: {
    decision: Decision;
    interruptId: string;
    /** The resume event sequence distinguishes fresh confirmations of the same decision. */
    seq?: number;
  };
  /** What the request asks for, shown in a monospace block (a command, a path, a URL). */
  action: string;
  /** Host-owned controls rendered above Approve and Deny while pending. */
  actions?: React.ReactNode;
  /** Set false when the host announces the approval status itself. */
  announce?: boolean;
  /** Extra context under the title. */
  detail?: string;
  /** In interrupt mode, the request stays pending until the host confirms the decision. */
  interruptId?: string;
  /** Visible words for the badges and buttons. English defaults. */
  labels?: ApprovalRequestLabels;
  /** Called when the user clicks Approve. The button exists while `status` is `pending`. */
  onApprove: () => void;
  /** Called when the user clicks Deny. The button exists while `status` is `pending`. */
  onDeny: () => void;
  /** Surface treatment. Default `inline`. */
  placement?: ApprovalRequestPlacement;
  /** Adds a "remember my choice" checkbox while the request is pending. */
  remember?: ApprovalRequestRemember;
  /** Risk of the requested action. Default `low`. */
  risk?: ApprovalRequestRisk;
  /** Request status when `interruptId` is absent. Default `pending`. */
  status?: ApprovalRequestStatus;
  /** Host-tracked decision for a submission from the `actions` slot. Keep it through acknowledgement. */
  submittedDecision?: Decision;
  /** Short name of the request. Labels the group. */
  title: string;
};

const DEFAULT_REMEMBER_LABEL = "Remember my choice";

const DEFAULT_RISK_LABELS: Record<ApprovalRequestRisk, string> = {
  high: "High risk",
  low: "Low risk",
  medium: "Medium risk",
};

const surfaceVariants = /* @__PURE__ */ cva(
  "flex w-full min-w-0 flex-col gap-3 border text-sm",
  {
    defaultVariants: {
      placement: "inline",
    },
    variants: {
      placement: {
        dialog:
          "max-w-lg gap-4 rounded-lg bg-background p-6 text-foreground shadow-lg",
        hud: "max-w-sm rounded-md bg-popover p-3 text-popover-foreground shadow-md",
        inline: "rounded-lg bg-card p-4 text-card-foreground",
      },
    },
  },
);

const dangerStyle = "border-destructive/40 bg-destructive/10 text-destructive";
const neutralStyle = "border-border bg-muted text-muted-foreground";
const successStyle = "border-success/40 bg-success/10 text-success";
const changeStyle = "border-success/40 text-foreground";

const riskStyles: Record<ApprovalRequestRisk, string> = {
  high: dangerStyle,
  low: neutralStyle,
  medium: "border-warning/40 bg-warning/10 text-warning",
};

const statusStyles: Record<StatusWord, string> = {
  approved: successStyle,
  cancelled: neutralStyle,
  denied: dangerStyle,
  edited: changeStyle,
  expired: neutralStyle,
  pending: "border-info/40 bg-info/10 text-info",
  retried: changeStyle,
};

function resolveLabel(custom: string | undefined, fallback: string): string {
  return custom !== undefined && custom.trim() !== "" ? custom : fallback;
}

function RememberRow({
  checked,
  label,
  onCheckedChange,
}: ApprovalRequestRemember): React.JSX.Element {
  const rememberId = React.useId();

  return (
    <div className="flex items-center gap-2">
      <Checkbox
        checked={checked}
        id={rememberId}
        onCheckedChange={(state) => {
          onCheckedChange?.(state === true);
        }}
      />
      <Label
        className="font-normal leading-snug text-muted-foreground"
        htmlFor={rememberId}
      >
        {resolveLabel(label, DEFAULT_REMEMBER_LABEL)}
      </Label>
    </div>
  );
}

function ApprovalRequestSummary({
  action,
  announce,
  detail,
  id,
  labels,
  ref,
  risk,
  title,
  word,
}: Pick<ApprovalRequestProps, "action" | "detail" | "labels" | "title"> & {
  announce: boolean;
  id: string;
  ref: React.Ref<HTMLSpanElement>;
  risk: ApprovalRequestRisk;
  word: StatusWord;
}) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Badge className={riskStyles[risk]} variant="outline">
          {resolveLabel(labels?.risk?.[risk], DEFAULT_RISK_LABELS[risk])}
        </Badge>
        <Badge
          aria-live={announce ? undefined : "off"}
          className={statusStyles[word]}
          ref={ref}
          role="status"
          tabIndex={-1}
          variant="outline"
        >
          {resolveLabel(
            labels?.status?.[word],
            word.charAt(0).toUpperCase() + word.slice(1),
          )}
        </Badge>
      </div>
      <p className="text-base font-semibold leading-snug" id={id}>
        {title}
      </p>
      {detail ? <p className="text-muted-foreground">{detail}</p> : null}
      <code className="block whitespace-pre-wrap break-words rounded-md border bg-muted px-3 py-2 font-mono text-sm text-foreground">
        {action}
      </code>
    </>
  );
}

function useApprovalFocus(
  pending: boolean,
  disabled: boolean | undefined,
  submitted: boolean,
) {
  const statusReference = React.useRef<HTMLSpanElement>(null);
  const focusedControl = React.useRef<HTMLElement>(null);
  const wasDisabled = React.useRef(false);

  React.useEffect(() => {
    if (!pending) return;
    const group = statusReference.current?.closest("fieldset");
    if (!group) return;
    const document = group.ownerDocument;
    const leave = (event: Event) => {
      const target =
        event.type === "pointerdown" ? focusedControl.current : group;
      if (event.target instanceof Node && !target?.contains(event.target)) {
        focusedControl.current = null;
      }
    };
    document.addEventListener("pointerdown", leave, true);
    document.addEventListener("focusin", leave, true);
    return () => {
      document.removeEventListener("pointerdown", leave, true);
      document.removeEventListener("focusin", leave, true);
    };
  }, [pending]);

  React.useLayoutEffect(() => {
    if (pending && disabled) {
      wasDisabled.current = true;
      return;
    }
    const recover = wasDisabled.current || (!pending && submitted);
    wasDisabled.current = false;
    const badge = statusReference.current;
    const control = focusedControl.current;
    if (!recover || !badge || !control) return;
    focusedControl.current = null;
    const document = badge.ownerDocument;
    if (document.activeElement !== document.body) return;

    if (pending) control.focus();
    if (document.activeElement === document.body) badge.focus();
  }, [disabled, pending, submitted]);

  return { focusedControl, statusReference };
}

function decisionKey(decision: Decision): string {
  return JSON.stringify(decision, (_, value: Json) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(
          Object.entries(value).sort(([key], [other]) =>
            key < other ? -1 : 1,
          ),
        )
      : value,
  );
}

type DecisionProps = Pick<
  ApprovalRequestProps,
  | "acknowledgement"
  | "disabled"
  | "interruptId"
  | "status"
  | "submittedDecision"
>;
type StockAction = "approve" | "deny";

function useInterruptStatus(
  interruptId: string | undefined,
  acknowledgement: ApprovalRequestProps["acknowledgement"],
  submitted: Decision | undefined,
): StatusWord {
  const [rejectedKey, setRejectedKey] = React.useState<string>();
  const confirmed =
    acknowledgement?.interruptId === interruptId ? acknowledgement : undefined;
  const confirmedKey = confirmed && decisionKey(confirmed.decision);
  const acknowledgementKey =
    confirmed && JSON.stringify([interruptId, confirmed.seq, confirmedKey]);
  // An earlier mismatch stays rejected across submissions until the response changes.
  const rejected =
    acknowledgementKey !== undefined &&
    (acknowledgementKey === rejectedKey ||
      (submitted !== undefined && confirmedKey !== decisionKey(submitted)));
  const nextRejectedKey = rejected ? acknowledgementKey : undefined;
  if (nextRejectedKey !== rejectedKey) {
    setRejectedKey(nextRejectedKey);
  }
  return confirmed && !rejected
    ? acknowledgedStatuses[confirmed.decision.action]
    : "pending";
}

function useApprovalDecision({
  acknowledgement,
  disabled,
  interruptId,
  status = "pending",
  submittedDecision,
}: DecisionProps) {
  const [stock, setStock] = React.useState<{
    decision: { action: StockAction };
    interruptId?: string;
  }>();
  const dispatching = React.useRef(false);
  React.useLayoutEffect(() => {
    dispatching.current = false;
  });
  const submitted =
    submittedDecision ??
    (stock?.interruptId === interruptId ? stock?.decision : undefined);
  const interruptStatus = useInterruptStatus(
    interruptId,
    acknowledgement,
    submitted,
  );
  const word = interruptId === undefined ? status : interruptStatus;
  const focus = useApprovalFocus(
    word === "pending",
    disabled,
    submitted !== undefined,
  );

  function submit(action: StockAction, callback: () => void) {
    if (disabled || dispatching.current) return;
    dispatching.current = true;
    setStock({ decision: { action }, interruptId });
    callback();
  }

  return { ...focus, submit, word };
}

function ApprovalRequestButtons({
  labels,
  onApprove,
  onDeny,
  submit,
}: Pick<ApprovalRequestProps, "labels" | "onApprove" | "onDeny"> & {
  submit: (action: StockAction, callback: () => void) => void;
}) {
  return (
    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <Button
        onClick={() => {
          submit("deny", onDeny);
        }}
        type="button"
        variant="outline"
      >
        {resolveLabel(labels?.deny, "Deny")}
      </Button>
      <Button
        onClick={() => {
          submit("approve", onApprove);
        }}
        type="button"
      >
        {resolveLabel(labels?.approve, "Approve")}
      </Button>
    </div>
  );
}

/**
 * Asks the user to approve or deny one action, such as an agent running a
 * command. It shows the risk and the status as words, the action in
 * monospace, and, while the request is pending, Approve and Deny buttons with
 * an optional "remember my choice" checkbox. Once the request reaches
 * approved, denied or expired, the buttons go away and the status word stays.
 *
 * The root is a `<fieldset>`, which exposes `role="group"` named by the title.
 * Passing `disabled` disables the buttons and the checkbox, for example while
 * the host sends the decision.
 *
 * @example
 * ```tsx
 * <ApprovalRequest
 *   action="rm -rf ./dist"
 *   onApprove={approve}
 *   onDeny={deny}
 *   risk="high"
 *   title="Delete build output"
 * />
 * ```
 */
export const ApprovalRequest = /* @__PURE__ */ named(
  "ApprovalRequest",
  ({
    acknowledgement,
    action,
    actions,
    announce = true,
    className,
    detail,
    disabled,
    interruptId,
    labels,
    onApprove,
    onDeny,
    onFocusCapture,
    placement = "inline",
    ref: reference,
    remember,
    risk = "low",
    status = "pending",
    submittedDecision,
    title,
    ...props
  }: ApprovalRequestProps & { ref?: React.Ref<HTMLFieldSetElement> }) => {
    const titleId = React.useId();
    const { focusedControl, statusReference, submit, word } =
      useApprovalDecision({
        acknowledgement,
        disabled,
        interruptId,
        status,
        submittedDecision,
      });

    return (
      <fieldset
        aria-labelledby={titleId}
        className={cn(surfaceVariants({ placement }), className)}
        disabled={disabled}
        onFocusCapture={(event) => {
          if (word === "pending") focusedControl.current = event.target;
          onFocusCapture?.(event);
        }}
        ref={reference}
        {...props}
      >
        <ApprovalRequestSummary
          action={action}
          announce={announce}
          detail={detail}
          id={titleId}
          labels={labels}
          ref={statusReference}
          risk={risk}
          title={title}
          word={word}
        />
        {word === "pending" ? (
          <>
            <hr className="border-border" />
            {remember ? <RememberRow {...remember} /> : null}
            {actions}
            <ApprovalRequestButtons
              labels={labels}
              onApprove={onApprove}
              onDeny={onDeny}
              submit={submit}
            />
          </>
        ) : null}
      </fieldset>
    );
  },
);
