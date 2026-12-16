import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { WalletCard } from "./wallet-card";

describe("WalletCard", () => {
  it("renders wallet balance information", () => {
    render(<WalletCard balanceLabel="128 credits" status="healthy" />);
    expect(screen.getByText("Wallet")).toBeVisible();
    expect(screen.getAllByText("128 credits").length).toBeGreaterThan(0);
  });

  it("renders supporting rows when provided", () => {
    render(
      <WalletCard
        availableLabel="96 credits"
        balanceLabel="128 credits"
        pendingLabel="32 credits"
        renewsLabel="Auto-refresh on May 1"
        status="low"
      />,
    );
    expect(screen.getByText("96 credits")).toBeVisible();
    expect(screen.getByText("32 credits")).toBeVisible();
    expect(screen.getAllByText("Auto-refresh on May 1").length).toBe(2);
  });

  it("calls each action handler when its button is clicked", () => {
    const onPrimaryAction = vi.fn();
    const onSecondaryAction = vi.fn();
    render(
      <WalletCard
        balanceLabel="0 credits"
        onPrimaryAction={onPrimaryAction}
        onSecondaryAction={onSecondaryAction}
        primaryActionLabel="Buy credits"
        secondaryActionLabel="Billing history"
        status="depleted"
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Buy credits" }));
    expect(onPrimaryAction).toHaveBeenCalledTimes(1);
    expect(onSecondaryAction).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Billing history" }));
    expect(onSecondaryAction).toHaveBeenCalledTimes(1);
    expect(onPrimaryAction).toHaveBeenCalledTimes(1);
  });

  it("renders no focusable action without its handler", () => {
    render(
      <WalletCard
        balanceLabel="0 credits"
        onSecondaryAction={vi.fn()}
        primaryActionLabel="Buy credits"
        secondaryActionLabel="Billing history"
        status="depleted"
      />,
    );
    expect(
      screen.queryByRole("button", { name: "Buy credits" }),
    ).not.toBeInTheDocument();
    expect(screen.getAllByRole("button")).toEqual([
      screen.getByRole("button", { name: "Billing history" }),
    ]);
  });

  it("leaves nothing focusable when no handler is passed", () => {
    const { container } = render(
      <WalletCard
        balanceLabel="0 credits"
        primaryActionLabel="Buy credits"
        secondaryActionLabel="Billing history"
        status="depleted"
      />,
    );
    expect(
      container.querySelectorAll("a[href], button, input, [tabindex]"),
    ).toHaveLength(0);
    expect(screen.queryByText("Buy credits")).not.toBeInTheDocument();
  });
});
