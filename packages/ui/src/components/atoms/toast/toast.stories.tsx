// manual
import { useEffect } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { Button } from "../button/button";

import {
  Toast,
  ToastAction,
  ToastClose,
  ToastDescription,
  ToastTitle,
} from "./toast";
import { toast } from "./toast-api";
import { Toaster } from "./toaster";

const meta = {
  args: {
    variant: "default",
  },
  argTypes: {
    variant: {
      control: "select",
      options: ["default", "destructive"],
    },
  },
  component: Toast,
  parameters: {
    layout: "centered",
  },
  title: "Overlay/Toast",
} satisfies Meta<typeof Toast>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  parameters: {
    a11y: {
      hover: {
        allow: ["hover-dismiss"],
        reason:
          "close button shows on hover and Escape does not hide it; fixed by #1078, remove this exception then",
      },
    },
  },
  render: (arguments_) => (
    <Toast {...arguments_}>
      <div className="grid gap-1">
        <ToastTitle>Notification</ToastTitle>
        <ToastDescription>Your changes have been saved.</ToastDescription>
      </div>
      <ToastClose />
    </Toast>
  ),
};

export const Destructive: Story = {
  args: {
    variant: "destructive",
  },
  parameters: {
    a11y: {
      hover: {
        allow: ["hover-dismiss"],
        reason:
          "close button shows on hover and Escape does not hide it; fixed by #1078, remove this exception then",
      },
    },
  },
  render: (arguments_) => (
    <Toast {...arguments_}>
      <div className="grid gap-1">
        <ToastTitle>Error</ToastTitle>
        <ToastDescription>
          Something went wrong. Please try again.
        </ToastDescription>
      </div>
      <ToastClose />
    </Toast>
  ),
};

export const WithAction: Story = {
  render: (arguments_) => (
    <Toast {...arguments_}>
      <div className="grid gap-1">
        <ToastTitle>Update available</ToastTitle>
        <ToastDescription>A new version is ready to install.</ToastDescription>
      </div>
      <ToastAction altText="Update now">Update</ToastAction>
    </Toast>
  ),
};

/** A Save button whose toast stays until the story unmounts. */
function SaveWithToast() {
  useEffect(
    () => () => {
      toast.dismiss();
    },
    [],
  );
  return (
    <>
      <Button
        onClick={() => {
          toast.success("Changes saved", {
            description: "Your profile is up to date.",
            duration: Number.POSITIVE_INFINITY,
            id: "saved",
          });
        }}
      >
        Save changes
      </Button>
      <Toaster />
    </>
  );
}

/**
 * Saves, and a toast confirms it (`toast()` with a `<Toaster />`). The toast
 * stays until the story unmounts, so the demo ends with it shown.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 5000 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await demo.click(canvas.getByRole("button", { name: "Save changes" }));
    const title = await page.findByText("Changes saved");
    await demo.hover(title);
    await expect(title).toBeVisible();
  }),
  render: () => <SaveWithToast />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
