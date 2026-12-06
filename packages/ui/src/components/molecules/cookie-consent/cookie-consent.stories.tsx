import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import * as React from "react";

import { demoPlay } from "../../../../.storybook/demo";

import { CookieConsent } from "./cookie-consent";

const meta = {
  argTypes: {
    actions: {
      control: "select",
      options: ["accept-primary", "equal"],
    },
    layout: {
      control: "select",
      options: ["card", "bar"],
    },
  },
  component: CookieConsent,
  decorators: [
    (Story) => (
      <div className="relative h-48 [transform:translateZ(0)]">
        <Story />
      </div>
    ),
  ],
  title: "Utility/CookieConsent",
} satisfies Meta<typeof CookieConsent>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithTitle: Story = {
  args: {
    title: "Audience measurement",
  },
  name: "With title",
};

export const CustomLabels: Story = {
  args: {
    declineText: "Refuser",
    labels: {
      close: "Fermer",
      region: "Consentement aux cookies",
    },
    showCloseButton: true,
  },
  name: "Custom labels",
};

export const Bar: Story = {
  args: {
    declineText: "Decline",
    layout: "bar",
    settingsHref: "/privacy",
    settingsText: "Privacy",
  },
};

export const EqualActions: Story = {
  args: {
    actions: "equal",
    declineText: "Decline",
  },
  name: "Equal actions",
};

export const BarWithTitleAndEqualActions: Story = {
  args: {
    actions: "equal",
    declineText: "Decline",
    layout: "bar",
    message: "We measure audience with privacy-friendly analytics.",
    settingsHref: "/privacy",
    settingsText: "Privacy",
    title: "Audience measurement",
  },
  name: "Bar with title and equal actions",
};

function ConsentChoice() {
  const [open, setOpen] = React.useState(true);
  const [choice, setChoice] = React.useState("No choice yet");
  return (
    <div className="flex flex-col items-start gap-3 p-4">
      <p className="text-sm" role="status">
        {choice}
      </p>
      <button
        className="rounded-md border px-3 py-1.5 text-sm hover:bg-accent"
        onClick={() => {
          setOpen(true);
        }}
        type="button"
      >
        Cookie settings
      </button>
      <CookieConsent
        declineText="Decline"
        onAccept={() => {
          setChoice("Cookies accepted");
        }}
        onDecline={() => {
          setChoice("Cookies declined");
        }}
        onOpenChange={setOpen}
        open={open}
        title="Audience measurement"
      />
    </div>
  );
}

/**
 * Declines the banner, opens it again from "Cookie settings" and accepts. It
 * ends on "Cookies accepted" with the banner closed.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6500 } },
  play: demoPlay(async (demo, { canvas }) => {
    const consent = () => canvas.queryByRole("dialog", { name: "Audience measurement" });
    await demo.click(canvas.getByRole("button", { name: "Decline" }));
    await waitFor(() => expect(consent()).toBeNull());
    await expect(canvas.getByRole("status")).toHaveTextContent("Cookies declined");
    await demo.click(canvas.getByRole("button", { name: "Cookie settings" }));
    await demo.click(await canvas.findByRole("button", { name: "Accept" }));
    await waitFor(() => expect(consent()).toBeNull());
    await expect(canvas.getByRole("status")).toHaveTextContent("Cookies accepted");
  }),
  render: () => <ConsentChoice />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
