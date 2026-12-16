import * as React from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { OrderSummary } from "./order-summary";

const noop = (): undefined => undefined;

function OrderSummaryDemo({
  promo,
  ...props
}: React.ComponentProps<typeof OrderSummary>): React.JSX.Element {
  const [value, setValue] = React.useState(promo?.value ?? "");

  return (
    <div className="w-full max-w-md">
      <OrderSummary
        {...props}
        promo={promo ? { ...promo, onValueChange: setValue, value } : undefined}
      />
    </div>
  );
}

const meta = {
  args: {
    lines: [
      { label: "Subtotal", value: "$120.00" },
      { label: "Shipping", value: "$8.00" },
      { label: "Tax", value: "$10.24" },
    ],
    promo: { onApply: noop, onValueChange: noop, value: "" },
    title: "Order summary",
    total: { label: "Total", value: "$138.24" },
  },
  argTypes: {
    checkoutLoading: { control: "boolean" },
    layout: {
      control: "select",
      options: ["desktop", "phone"],
    },
  },
  component: OrderSummary,
  render: (args) => <OrderSummaryDemo {...args} />,
  title: "Account & Billing/OrderSummary",
} satisfies Meta<typeof OrderSummary>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Phone: Story = {
  args: { layout: "phone" },
};

export const WithoutPromo: Story = {
  args: { promo: undefined },
};

export const PromoApplying: Story = {
  args: {
    promo: {
      labels: { apply: "Applying" },
      onApply: noop,
      onValueChange: noop,
      status: "applying",
      value: "SAVE10",
    },
  },
};

export const PromoError: Story = {
  args: {
    promo: {
      hint: "This code has expired.",
      onApply: noop,
      onValueChange: noop,
      status: "error",
      value: "OLD10",
    },
  },
};

export const CheckoutLoading: Story = {
  args: { checkoutLoading: true },
};

const CART_LINES = [
  { label: "Subtotal", value: "$120.00" },
  { label: "Shipping", value: "$8.00" },
  { label: "Tax", value: "$10.24" },
];

function PromoCheckout() {
  const [code, setCode] = React.useState("");
  const [applied, setApplied] = React.useState(false);
  const [invalid, setInvalid] = React.useState(false);
  const apply = () => {
    const valid = code.trim().toUpperCase() === "SAVE10";
    setApplied(valid);
    setInvalid(!valid);
  };
  return (
    <div className="w-full max-w-md">
      <OrderSummary
        lines={
          applied
            ? [...CART_LINES, { label: "Discount (SAVE10)", value: "-$12.00" }]
            : CART_LINES
        }
        promo={{
          hint: applied ? "SAVE10 applied: 10% off the subtotal." : undefined,
          labels: { error: "That code is not valid." },
          onApply: apply,
          onValueChange: (value) => {
            setCode(value);
            setInvalid(false);
          },
          status: invalid ? "error" : "idle",
          value: code,
        }}
        title="Order summary"
        total={{ label: "Total", value: applied ? "$126.24" : "$138.24" }}
      />
    </div>
  );
}

/**
 * Applies an incomplete promo code, which is refused, then completes it to
 * SAVE10, which adds the discount. It ends on the discounted total.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 7500 } },
  play: demoPlay(async (demo, { canvas }) => {
    const code = canvas.getByRole("textbox", { name: "Promo code" });
    const apply = canvas.getByRole("button", { name: "Apply" });
    await demo.type(code, "SAVE");
    await demo.click(apply);
    await expect(canvas.getByRole("alert")).toHaveTextContent("That code is not valid.");
    await demo.type(code, "10");
    await waitFor(() => expect(canvas.queryByRole("alert")).toBeNull());
    await demo.click(apply);
    await expect(canvas.getByText("Discount (SAVE10)")).toBeVisible();
    await expect(canvas.getByText("$126.24")).toBeVisible();
    await expect(canvas.getByText("SAVE10 applied: 10% off the subtotal.")).toBeVisible();
  }),
  render: () => <PromoCheckout />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
