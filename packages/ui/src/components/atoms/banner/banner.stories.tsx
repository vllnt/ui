import type { Meta, StoryObj } from "@storybook/react-vite";
import { CircleCheck, CircleX, Info, TriangleAlert } from "lucide-react";
import { expect } from "storybook/test";
import * as React from "react";

import { demoPlay } from "../../../../.storybook/demo";

import { Banner, BannerAction } from "./banner";

const meta = {
  args: {
    children: "Your trial expires in 3 days.",
    dismissible: false,
    variant: "info",
  },
  argTypes: {
    variant: {
      control: "select",
      options: ["info", "warning", "success", "destructive"],
    },
  },
  component: Banner,
  title: "Core/Banner",
} satisfies Meta<typeof Banner>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Warning: Story = {
  args: {
    children: "Scheduled maintenance tonight at 11pm UTC.",
    variant: "warning",
  },
};

export const Success: Story = {
  args: {
    children: "Your account has been upgraded!",
    variant: "success",
  },
};

export const Destructive: Story = {
  args: {
    children: "Payment failed. Update billing info.",
    variant: "destructive",
  },
};

export const Dismissible: Story = {
  args: {
    children: "You can close this announcement.",
    dismissible: true,
    variant: "info",
  },
};

export const WithAction: Story = {
  args: {
    dismissible: true,
    variant: "warning",
  },
  render: (args) => (
    <Banner {...args}>
      Your trial expires in 3 days.
      <BannerAction>Upgrade now</BannerAction>
    </Banner>
  ),
};

/** Every variant with an icon. The icon reads at 3:1 or more on its bar in light and dark. */
export const WithIcon: Story = {
  render: () => (
    <div className="flex flex-col gap-2">
      <Banner icon={<Info />} variant="info">
        Version 2.0 is out. Read the release notes.
      </Banner>
      <Banner icon={<CircleCheck />} variant="success">
        Your account has been upgraded!
      </Banner>
      <Banner icon={<TriangleAlert />} variant="warning">
        Scheduled maintenance tonight at 11pm UTC.
      </Banner>
      <Banner icon={<CircleX />} variant="destructive">
        Payment failed. Update billing info.
      </Banner>
    </div>
  ),
};

function Announcements() {
  const [round, setRound] = React.useState(0);
  const [open, setOpen] = React.useState(2);
  return (
    <div className="flex w-[28rem] flex-col gap-2">
      <Banner
        dismissible
        dismissLabel="Dismiss maintenance notice"
        key={`maintenance-${round}`}
        onDismiss={() => {
          setOpen((count) => count - 1);
        }}
        variant="warning"
      >
        Scheduled maintenance tonight at 11pm UTC.
      </Banner>
      <Banner
        dismissible
        dismissLabel="Dismiss release notice"
        key={`release-${round}`}
        onDismiss={() => {
          setOpen((count) => count - 1);
        }}
        variant="info"
      >
        Version 2.0 is out. Read the release notes.
      </Banner>
      {open === 0 ? (
        <button
          className="self-start rounded-md border px-3 py-1.5 text-sm hover:bg-accent"
          onClick={() => {
            setOpen(2);
            setRound((value) => value + 1);
          }}
          type="button"
        >
          Show announcements
        </button>
      ) : null}
    </div>
  );
}

/**
 * Dismisses the maintenance notice, then the release notice, and brings
 * both back. It ends with both banners shown.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6000 } },
  play: demoPlay(async (demo, { canvas }) => {
    await demo.click(canvas.getByRole("button", { name: "Dismiss maintenance notice" }));
    await expect(canvas.queryByText(/Scheduled maintenance/)).toBeNull();
    await demo.click(canvas.getByRole("button", { name: "Dismiss release notice" }));
    await expect(canvas.queryByText(/Version 2.0/)).toBeNull();
    await demo.click(canvas.getByRole("button", { name: "Show announcements" }));
    await expect(canvas.getByText(/Scheduled maintenance/)).toBeVisible();
    await expect(canvas.getByText(/Version 2.0/)).toBeVisible();
  }),
  render: () => <Announcements />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
