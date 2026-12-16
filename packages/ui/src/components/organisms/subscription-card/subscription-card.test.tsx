import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SubscriptionCard } from "./subscription-card";

describe("SubscriptionCard", () => {
  it("renders billing summary content", () => {
    render(
      <SubscriptionCard
        plan="growth"
        priceLabel="$49/mo"
        renewalLabel="Renews on May 1"
        status="active"
      />,
    );
    expect(screen.getByText("Subscription")).toBeVisible();
    expect(screen.getByText("$49/mo")).toBeVisible();
    expect(screen.getByText("Growth")).toBeVisible();
  });

  it("renders optional detail rows", () => {
    render(
      <SubscriptionCard
        plan="starter"
        priceLabel="$19/mo"
        renewalLabel="Trial ends Apr 30"
        seatsLabel="3 seats"
        status="trialing"
        usageLabel="1.2M tokens"
      />,
    );
    expect(screen.getByText("3 seats")).toBeVisible();
    expect(screen.getByText("1.2M tokens")).toBeVisible();
    expect(screen.getByText("Trialing")).toBeVisible();
  });

  it.each([
    ["active", "Active", "text-success"],
    ["canceled", "Canceled", "text-muted-foreground"],
    ["past-due", "Past due", "text-warning"],
    ["trialing", "Trialing", "text-info"],
  ] as const)(
    "status %s shows %s with its colour on the dot only",
    (status, label, dotClass) => {
      render(
        <SubscriptionCard
          plan="growth"
          priceLabel="$49/mo"
          renewalLabel="Renews on May 1"
          status={status}
        />,
      );
      const chip = screen.getByText(label);
      expect(chip.querySelector("[data-badge-dot]")).toHaveClass(dotClass);
      expect(chip).toHaveClass("bg-secondary", "shrink-0", "whitespace-nowrap");
      expect(chip.className).not.toMatch(
        /(?:bg|border)-(?:amber|emerald|red|sky|slate)-|\/(?:5|10|40)\b/,
      );
    },
  );

  it("calls each action handler when its button is clicked", () => {
    const onPrimaryAction = vi.fn();
    const onSecondaryAction = vi.fn();
    render(
      <SubscriptionCard
        onPrimaryAction={onPrimaryAction}
        onSecondaryAction={onSecondaryAction}
        plan="enterprise"
        priceLabel="Custom"
        primaryActionLabel="Manage plan"
        renewalLabel="Annual contract"
        secondaryActionLabel="View invoices"
        status="active"
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Manage plan" }));
    expect(onPrimaryAction).toHaveBeenCalledTimes(1);
    expect(onSecondaryAction).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "View invoices" }));
    expect(onSecondaryAction).toHaveBeenCalledTimes(1);
    expect(onPrimaryAction).toHaveBeenCalledTimes(1);
  });

  it("renders no focusable action without its handler", () => {
    render(
      <SubscriptionCard
        onSecondaryAction={vi.fn()}
        plan="enterprise"
        priceLabel="Custom"
        primaryActionLabel="Manage plan"
        renewalLabel="Annual contract"
        secondaryActionLabel="View invoices"
        status="active"
      />,
    );
    expect(
      screen.queryByRole("button", { name: "Manage plan" }),
    ).not.toBeInTheDocument();
    expect(screen.getAllByRole("button")).toEqual([
      screen.getByRole("button", { name: "View invoices" }),
    ]);
  });

  it("leaves nothing focusable when no handler is passed", () => {
    const { container } = render(
      <SubscriptionCard
        plan="enterprise"
        priceLabel="Custom"
        primaryActionLabel="Manage plan"
        renewalLabel="Annual contract"
        secondaryActionLabel="View invoices"
        status="active"
      />,
    );
    expect(
      container.querySelectorAll("a[href], button, input, [tabindex]"),
    ).toHaveLength(0);
    expect(screen.queryByText("Manage plan")).not.toBeInTheDocument();
  });
});
