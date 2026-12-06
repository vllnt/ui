import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { expectUndefinedLabelsKeepDefaults } from "../../../lib/__tests__/undefined-labels";

import {
  formatTransactionAmount,
  formatTransactionDate,
  type Transaction,
  TransactionList,
  type TransactionListSubscriptionRowProps,
} from "./transaction-list";

const FIXED_DATE = Date.UTC(2025, 2, 10);
const FIXED_DATE_LATER = Date.UTC(2025, 2, 8);

const TRANSACTIONS: Transaction[] = [
  {
    amountCents: 2000,
    createdAt: FIXED_DATE,
    description: "Credit reload",
    id: "1",
    type: "credit",
  },
  {
    amountCents: 150,
    createdAt: FIXED_DATE_LATER,
    description: "API usage - March",
    id: "2",
    type: "debit",
  },
];

describe("formatTransactionAmount", () => {
  it("formats with the default locale and currency", () => {
    expect(formatTransactionAmount(2000)).toBe("$20.00");
  });

  it("respects the locale + currency overrides", () => {
    expect(
      formatTransactionAmount(2000, { currency: "EUR", locale: "en-IE" }),
    ).toMatch(/€20\.00/);
  });

  it("delegates sign placement to Intl when signDisplay is set", () => {
    expect(formatTransactionAmount(2000, { signDisplay: "always" })).toBe(
      "+$20.00",
    );
    expect(formatTransactionAmount(-150, { signDisplay: "always" })).toBe(
      "-$1.50",
    );
  });

  it("produces well-formed bidirectional output for RTL locales", () => {
    const intlNegative = new Intl.NumberFormat("ar-SA", {
      currency: "SAR",
      signDisplay: "always",
      style: "currency",
    }).format(-20);
    expect(
      formatTransactionAmount(-2000, {
        currency: "SAR",
        locale: "ar-SA",
        signDisplay: "always",
      }),
    ).toBe(intlNegative);
  });
});

describe("formatTransactionDate", () => {
  it("formats with the default locale", () => {
    expect(formatTransactionDate(FIXED_DATE)).toMatch(/2025/);
  });
});

function renderSubscription(
  props: Partial<TransactionListSubscriptionRowProps> = {},
) {
  return render(
    <TransactionList transactions={[]}>
      <TransactionList.Pinned>
        <TransactionList.SubscriptionRow
          amountCents={1200}
          interval="month"
          plan="AI OS Pro"
          status="active"
          {...props}
        />
      </TransactionList.Pinned>
    </TransactionList>,
  );
}

describe("TransactionList", () => {
  it("renders all transactions in order with type attributes and signed amounts", () => {
    const { container } = render(
      <TransactionList transactions={TRANSACTIONS} />,
    );
    expect(screen.getByText("Credit reload")).toBeInTheDocument();
    expect(screen.getByText("API usage - March")).toBeInTheDocument();
    const items = container.querySelectorAll("li[data-transaction-type]");
    expect(items.length).toBe(2);
    expect(items[0]).toHaveAttribute("data-transaction-type", "credit");
    expect(items[1]).toHaveAttribute("data-transaction-type", "debit");
    expect(screen.getByText("+$20.00")).toBeInTheDocument();
    expect(screen.getByText("-$1.50")).toBeInTheDocument();
  });

  it("renders the empty message when no transactions and no children", () => {
    render(
      <TransactionList emptyMessage="No transactions yet" transactions={[]} />,
    );
    expect(screen.getByText("No transactions yet")).toBeInTheDocument();
  });

  it("hides the empty message when pinned children are rendered", () => {
    render(
      <TransactionList emptyMessage="No txn" transactions={[]}>
        <TransactionList.Pinned>
          <TransactionList.SubscriptionRow
            amountCents={1200}
            interval="month"
            plan="AI OS Pro"
            status="active"
          />
        </TransactionList.Pinned>
      </TransactionList>,
    );
    expect(screen.queryByText("No txn")).not.toBeInTheDocument();
    expect(screen.getByText("AI OS Pro")).toBeInTheDocument();
  });

  it("renders the active badge on a neutral row", () => {
    const { container } = renderSubscription();
    expect(screen.getByText("Active")).toBeInTheDocument();
    const subscriptionRow = container.querySelector("[data-status]");
    expect(subscriptionRow).toHaveAttribute("data-status", "active");
    expect(subscriptionRow?.className).not.toMatch(/emerald/);
  });

  it.each([
    ["active", "Active", "text-success"],
    ["trialing", "Trial", "text-info"],
    ["past_due", "Past due", "text-destructive"],
    ["canceled", "Canceled", "text-muted-foreground"],
  ] as const)(
    "status %s puts its colour on the badge dot, not the surface",
    (status, label, dotClass) => {
      renderSubscription({ plan: "Plan", status });
      const chip = screen.getByText(label);
      expect(chip.querySelector("[data-badge-dot]")).toHaveClass(dotClass);
      expect(chip).toHaveClass("bg-secondary");
      expect(chip.className).not.toMatch(/bg-destructive|bg-primary/);
    },
  );

  it("renders the renewal date when provided", () => {
    renderSubscription({ renewsAt: Date.UTC(2025, 3, 15) });
    expect(screen.getByText(/Renews/)).toBeInTheDocument();
    expect(screen.getByText(/2025/)).toBeInTheDocument();
  });

  it("formats the per-interval amount", () => {
    renderSubscription({ currency: "EUR", locale: "en-IE" });
    expect(screen.getByText(/€12\.00\/mo/)).toBeInTheDocument();
  });

  it.each([
    ["active", "Active"],
    ["trialing", "Trial"],
    ["past_due", "Past due"],
    ["canceled", "Canceled"],
  ] as const)(
    "renders status=%s with badge label %s",
    (status, expectedLabel) => {
      renderSubscription({ plan: "Plan", status });
      expect(screen.getByText(expectedLabel)).toBeInTheDocument();
    },
  );
});

it("keeps the default labels when a label is undefined (#1055)", () => {
  expectUndefinedLabelsKeepDefaults(
    (labels) => (
      <TransactionList transactions={[]}>
        <TransactionList.Pinned>
          <TransactionList.SubscriptionRow
            amountCents={1200}
            interval="month"
            labels={labels}
            plan="AI OS Pro"
            status="active"
          />
        </TransactionList.Pinned>
      </TransactionList>
    ),
    {
      active: undefined,
      canceled: undefined,
      pastDue: undefined,
      renews: undefined,
      trialing: undefined,
    },
  );
});
