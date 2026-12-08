import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { TagGroup, TagGroupItem } from "./tag-group";

const meta = {
  args: { children: null },
  component: TagGroup,
  title: "Form/TagGroup",
} satisfies Meta<typeof TagGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Selectable: Story = {
  render: () => (
    <TagGroup defaultValue={["design"]} label="Topics" selectionMode="multiple">
      <TagGroupItem value="design">Design</TagGroupItem>
      <TagGroupItem value="engineering">Engineering</TagGroupItem>
      <TagGroupItem value="product">Product</TagGroupItem>
    </TagGroup>
  ),
};

export const Removable: Story = {
  render: () => (
    <TagGroup label="Applied filters">
      <TagGroupItem onRemove={() => undefined} value="open">
        Open
      </TagGroupItem>
      <TagGroupItem onRemove={() => undefined} value="mine">
        Assigned to me
      </TagGroupItem>
    </TagGroup>
  ),
};

export const CustomRemoveLabel: Story = {
  render: () => (
    <TagGroup
      label="Filtres appliqués"
      labels={{ remove: (tag) => `Supprimer ${tag}` }}
    >
      <TagGroupItem onRemove={() => undefined} value="ouvert">
        Ouvert
      </TagGroupItem>
      <TagGroupItem onRemove={() => undefined} value="moi">
        Assigné à moi
      </TagGroupItem>
    </TagGroup>
  ),
};

/** Adds Engineering and Product to the topics, then drops Design. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 5500 } },
  play: demoPlay(async (demo, { canvas }) => {
    await demo.click(canvas.getByRole("button", { name: "Engineering" }));
    await demo.click(canvas.getByRole("button", { name: "Product" }));
    await demo.click(canvas.getByRole("button", { name: "Design" }));
    await expect(canvas.getByRole("button", { name: "Engineering" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(canvas.getByRole("button", { name: "Design" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  }),
  render: Selectable.render,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
