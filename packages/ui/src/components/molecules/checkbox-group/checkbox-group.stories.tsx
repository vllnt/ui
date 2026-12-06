import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { CheckboxGroup, CheckboxGroupItem } from "./checkbox-group";

const meta = {
  args: { children: null },
  component: CheckboxGroup,
  title: "Form/CheckboxGroup",
} satisfies Meta<typeof CheckboxGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <CheckboxGroup defaultValue={["email"]}>
      <CheckboxGroupItem value="email">Email</CheckboxGroupItem>
      <CheckboxGroupItem value="sms">SMS</CheckboxGroupItem>
      <CheckboxGroupItem value="push">Push notifications</CheckboxGroupItem>
    </CheckboxGroup>
  ),
};

export const Horizontal: Story = {
  render: () => (
    <CheckboxGroup orientation="horizontal">
      <CheckboxGroupItem value="react">React</CheckboxGroupItem>
      <CheckboxGroupItem value="vue">Vue</CheckboxGroupItem>
      <CheckboxGroupItem value="svelte">Svelte</CheckboxGroupItem>
    </CheckboxGroup>
  ),
};

export const Disabled: Story = {
  render: () => (
    <CheckboxGroup defaultValue={["a"]} disabled>
      <CheckboxGroupItem value="a">Locked A</CheckboxGroupItem>
      <CheckboxGroupItem value="b">Locked B</CheckboxGroupItem>
    </CheckboxGroup>
  ),
};

/** Adds SMS and push notifications, then turns email off. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6000 } },
  play: demoPlay(async (demo, { canvas }) => {
    await demo.click(canvas.getByRole("checkbox", { name: "SMS" }));
    await demo.click(canvas.getByRole("checkbox", { name: "Push notifications" }));
    await demo.click(canvas.getByRole("checkbox", { name: "Email" }));
    await expect(canvas.getByRole("checkbox", { name: "Push notifications" })).toBeChecked();
    await expect(canvas.getByRole("checkbox", { name: "Email" })).not.toBeChecked();
  }),
  render: Default.render,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
