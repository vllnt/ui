"use client";

import * as React from "react";

import { named } from "../../../lib/named";
import { cn } from "../../../lib/utils";
import { Button } from "../../atoms/button/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "../../atoms/card/card";
import {
  CreditBadge,
  type CreditBadgeStatus,
} from "../../molecules/credit-badge/credit-badge";

export type WalletCardProps = React.ComponentPropsWithoutRef<typeof Card> & {
  availableLabel?: string;
  balanceLabel: string;
  note?: string;
  /** Runs the primary action. Without it, the primary button does not render. */
  onPrimaryAction?: () => void;
  /** Runs the secondary action. Without it, the secondary button does not render. */
  onSecondaryAction?: () => void;
  pendingLabel?: string;
  primaryActionLabel?: string;
  renewsLabel?: string;
  secondaryActionLabel?: string;
  status: CreditBadgeStatus;
};

type WalletActionsProps = {
  onPrimaryAction?: () => void;
  onSecondaryAction?: () => void;
  primaryActionLabel?: string;
  secondaryActionLabel?: string;
};

type WalletDetailsProps = {
  availableLabel?: string;
  balanceLabel: string;
  note?: string;
  pendingLabel?: string;
  renewsLabel?: string;
};

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}

function WalletDetails({
  availableLabel,
  balanceLabel,
  note,
  pendingLabel,
  renewsLabel,
}: WalletDetailsProps) {
  return (
    <CardContent className="space-y-4">
      <div className="rounded-lg border border-border/70 bg-background px-4 py-3">
        <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
          Current balance
        </p>
        <p className="mt-2 text-3xl font-semibold tracking-tight">
          {balanceLabel}
        </p>
      </div>
      <div className="space-y-3 rounded-lg border border-border/70 bg-muted/20 p-4">
        {availableLabel ? (
          <DetailRow label="Available now" value={availableLabel} />
        ) : null}
        {pendingLabel ? (
          <DetailRow label="Pending" value={pendingLabel} />
        ) : null}
        {renewsLabel ? <DetailRow label="Refresh" value={renewsLabel} /> : null}
      </div>
      {note ? (
        <p className="rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground">
          {note}
        </p>
      ) : null}
    </CardContent>
  );
}

function WalletActions({
  onPrimaryAction,
  onSecondaryAction,
  primaryActionLabel,
  secondaryActionLabel,
}: WalletActionsProps) {
  // A button needs both its label and its handler to render, so no dead
  // control sits in the tab order.
  const showPrimary = Boolean(primaryActionLabel && onPrimaryAction);
  const showSecondary = Boolean(secondaryActionLabel && onSecondaryAction);
  if (!showPrimary && !showSecondary) {
    return null;
  }

  return (
    <CardFooter className="flex flex-col gap-2 sm:flex-row sm:justify-end">
      {showSecondary ? (
        <Button
          className="w-full sm:w-auto"
          onClick={onSecondaryAction}
          variant="outline"
        >
          {secondaryActionLabel}
        </Button>
      ) : null}
      {showPrimary ? (
        <Button className="w-full sm:w-auto" onClick={onPrimaryAction}>
          {primaryActionLabel}
        </Button>
      ) : null}
    </CardFooter>
  );
}

export const WalletCard = /* @__PURE__ */ named(
  "WalletCard",
  ({
    availableLabel,
    balanceLabel,
    className,
    note,
    onPrimaryAction,
    onSecondaryAction,
    pendingLabel,
    primaryActionLabel,
    ref: reference,
    renewsLabel,
    secondaryActionLabel,
    status,
    ...props
  }: WalletCardProps & {
    ref?: React.Ref<React.ComponentRef<typeof Card>>;
  }) => {
    return (
      <Card
        className={cn(
          "w-full max-w-md border-border/70 bg-card shadow-sm",
          className,
        )}
        ref={reference}
        {...props}
      >
        <CardHeader className="space-y-4 pb-4">
          <div className="space-y-1">
            <CardTitle className="text-lg">Wallet</CardTitle>
            <CardDescription>
              Track credits, pending top-ups, and replenishment timing.
            </CardDescription>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-muted/30 px-4 py-3">
            <div>
              <p className="text-sm font-medium">Available balance</p>
              <p className="text-xs text-muted-foreground">
                {renewsLabel ?? "Credits refresh automatically when enabled."}
              </p>
            </div>
            <CreditBadge amount={balanceLabel} status={status} />
          </div>
        </CardHeader>
        <WalletDetails
          availableLabel={availableLabel}
          balanceLabel={balanceLabel}
          note={note}
          pendingLabel={pendingLabel}
          renewsLabel={renewsLabel}
        />
        <WalletActions
          onPrimaryAction={onPrimaryAction}
          onSecondaryAction={onSecondaryAction}
          primaryActionLabel={primaryActionLabel}
          secondaryActionLabel={secondaryActionLabel}
        />
      </Card>
    );
  },
);
