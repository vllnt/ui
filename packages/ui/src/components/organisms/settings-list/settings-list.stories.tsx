import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { Avatar, AvatarFallback } from "../../atoms/avatar/avatar";
import { Switch } from "../../atoms/switch/switch";
import { SettingsList, SettingsListItem } from "./settings-list";

const meta = {
  args: {
    description: "Manage your profile, alerts and privacy.",
    title: "Personal settings",
    variant: "inset-grouped",
  },
  argTypes: {
    variant: {
      control: "select",
      options: ["inset-grouped", "plain"],
    },
  },
  component: SettingsList,
  render: (args) => (
    <SettingsList {...args} className="max-w-md">
      <SettingsListItem
        description="Profile, email and password"
        href="/account"
        label="Account"
        leading={
          <Avatar>
            <AvatarFallback>BN</AvatarFallback>
          </Avatar>
        }
      />
      <SettingsListItem
        control={<Switch defaultChecked />}
        description="Push alerts for mentions and replies"
        label="Notifications"
      />
      <SettingsListItem
        href="/privacy"
        label="Privacy"
        meta="Friends only"
      />
      <SettingsListItem control={<Switch />} label="Sounds" />
    </SettingsList>
  ),
  title: "Account & Billing/SettingsList",
} satisfies Meta<typeof SettingsList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Plain: Story = {
  args: {
    variant: "plain",
  },
};

export const WithoutHeader: Story = {
  args: {
    description: undefined,
    title: undefined,
  },
};

export const Empty: Story = {
  render: (args) => <SettingsList {...args} className="max-w-md" />,
};

/**
 * Turns sounds on, notifications off and notifications on again. It ends
 * with both switches on.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const sounds = canvas.getByRole("switch", { name: "Sounds" });
    const notifications = canvas.getByRole("switch", { name: "Notifications" });
    await demo.click(sounds);
    await expect(sounds).toBeChecked();
    await demo.click(notifications);
    await expect(notifications).not.toBeChecked();
    await demo.click(notifications);
    await expect(notifications).toBeChecked();
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
