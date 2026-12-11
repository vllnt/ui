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
  /** Host-confirmed agent `resume` event. Its interrupt ID must match `interruptId`. */
  acknowledgement?: {
    decision: { action: keyof typeof acknowledgedStatuses };
    interruptId: string;
  };
  /** What the request asks for, shown in a monospace block (a command, a path, a URL). */
  action: string;
  /** Host-owned controls rendered above Approve and Deny while pending. */
  actions?: React.ReactNode;
  /** Extra context under the title. */
  detail?: string;
  /** In interrupt mode, the request stays pending until the host confirms this ID. */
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

const riskStyles: Record<ApprovalRequestRisk, string> = {
  high: dangerStyle,
  low: neutralStyle,
  medium: "border-warning/40 bg-warning/10 text-warning",
};

const statusStyles: Record<StatusWord, string> = {
  approved: successStyle,
  cancelled: neutralStyle,
  denied: dangerStyle,
  edited: successStyle,
  expired: neutralStyle,
  pending: "border-info/40 bg-info/10 text-info",
  retried: successStyle,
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
  detail,
  id,
  labels,
  ref,
  risk,
  title,
  word,
}: Pick<ApprovalRequestProps, "action" | "detail" | "labels" | "title"> & {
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

function useApprovalFocus(isPending: boolean, disabled: boolean | undefined) {
  const statusReference = React.useRef<HTMLSpanElement>(null);
  const focusedControl = React.useRef<HTMLElement>(null);

  React.useLayoutEffect(() => {
    const badge = statusReference.current;
    const control = focusedControl.current;
    if (!badge || !control || (isPending && disabled)) return;
    const document = badge.ownerDocument;
    if (document.activeElement !== document.body) return;

    if (isPending) control.focus();
    if (document.activeElement === document.body) badge.focus();
  }, [disabled, isPending]);

  return { focusedControl, statusReference };
}

function resolveStatus(
  status: ApprovalRequestStatus,
  interruptId: string | undefined,
  acknowledgement: ApprovalRequestProps["acknowledgement"],
): StatusWord {
  if (interruptId === undefined) return status;
  return acknowledgement?.interruptId === interruptId
    ? acknowledgedStatuses[acknowledgement.decision.action]
    : "pending";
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
    title,
    ...props
  }: ApprovalRequestProps & { ref?: React.Ref<HTMLFieldSetElement> }) => {
    const titleId = React.useId();
    const word = resolveStatus(status, interruptId, acknowledgement);
    const isPending = word === "pending";
    const { focusedControl, statusReference } = useApprovalFocus(
      isPending,
      disabled,
    );

    return (
      <fieldset
        aria-labelledby={titleId}
        className={cn(surfaceVariants({ placement }), className)}
        disabled={disabled}
        onFocusCapture={(event) => {
          focusedControl.current = event.target;
          onFocusCapture?.(event);
        }}
        ref={reference}
        {...props}
      >
        <ApprovalRequestSummary
          action={action}
          detail={detail}
          id={titleId}
          labels={labels}
          ref={statusReference}
          risk={risk}
          title={title}
          word={word}
        />
        {isPending ? (
          <>
            <hr className="border-border" />
            {remember ? <RememberRow {...remember} /> : null}
            {actions}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button onClick={onDeny} type="button" variant="outline">
                {resolveLabel(labels?.deny, "Deny")}
              </Button>
              <Button onClick={onApprove} type="button">
                {resolveLabel(labels?.approve, "Approve")}
              </Button>
            </div>
          </>
        ) : null}
      </fieldset>
    );
  },
);
