import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "./tabs";

import type { TabsProps } from "./tabs";

const meta = {
  args: {
    children: null,
    defaultValue: "account",
    variant: "underline",
  },
  argTypes: {
    variant: {
      control: "select",
      options: ["link", "pill", "underline"],
    },
  },
  component: Tabs,
  title: "Navigation/Tabs",
} satisfies Meta<typeof Tabs>;

export default meta;
type Story = StoryObj<typeof meta>;

function renderAccountTabs(args: TabsProps): React.ReactNode {
  return (
    <Tabs {...args} className="w-full max-w-md">
      <TabsList aria-label="Account settings">
        <TabsTrigger value="account">Account</TabsTrigger>
        <TabsTrigger value="password">Password</TabsTrigger>
        <TabsTrigger value="notifications">Notifications</TabsTrigger>
      </TabsList>
      <TabsContent value="account">
        <p className="text-sm">Update your name and email address.</p>
      </TabsContent>
      <TabsContent value="password">
        <p className="text-sm">Change your password and sign out elsewhere.</p>
      </TabsContent>
      <TabsContent value="notifications">
        <p className="text-sm">Choose which emails you receive.</p>
      </TabsContent>
    </Tabs>
  );
}

/**
 * Tab to the active tab, then use ArrowLeft / ArrowRight (or Home / End) to
 * move between tabs; the focused tab is activated.
 */
export const Default: Story = {
  render: renderAccountTabs,
};

/** `variant="pill"`: the active trigger gets a filled, rounded background. */
export const VariantPill: Story = {
  args: { variant: "pill" },
  render: renderAccountTabs,
};

/** `variant="link"`: text-only triggers; the active one is underlined. */
export const VariantLink: Story = {
  args: { variant: "link" },
  render: renderAccountTabs,
};

/**
 * Moves from Account to Password, then Notifications.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 5000 } },
  play: demoPlay(async (demo, { canvas }) => {
    await demo.click(canvas.getByRole("tab", { name: "Password" }));
    await demo.click(canvas.getByRole("tab", { name: "Notifications" }));
    await expect(
      canvas.getByRole("tab", { name: "Notifications" }),
    ).toHaveAttribute("aria-selected", "true");
    await expect(
      canvas.getByText("Choose which emails you receive."),
    ).toBeVisible();
  }),
  render: Default.render,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
