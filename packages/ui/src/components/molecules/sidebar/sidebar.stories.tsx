// manual
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { SidebarProvider } from "../../atoms/sidebar-provider/sidebar-provider";

import { Sidebar } from "./sidebar";

const sampleSections = [
  {
    items: [
      { href: "/introduction", title: "Introduction" },
      { href: "/installation", title: "Installation" },
      { href: "/quickstart", title: "Quick Start" },
    ],
    title: "Getting Started",
  },
  {
    collapsible: true,
    defaultOpen: true,
    items: [
      { href: "/button", title: "Button" },
      { href: "/input", title: "Input" },
      { href: "/dialog", title: "Dialog" },
      { href: "/dropdown", title: "Dropdown Menu" },
    ],
    title: "Components",
  },
  {
    collapsible: true,
    defaultOpen: false,
    items: [
      { href: "/theming", title: "Theming" },
      { href: "/customization", title: "Customization" },
    ],
    title: "Advanced",
  },
];

const meta = {
  component: Sidebar,
  decorators: [
    (Story) => (
      <SidebarProvider>
        <div style={{ display: "flex", height: "500px" }}>
          <Story />
        </div>
      </SidebarProvider>
    ),
  ],
  parameters: {
    layout: "fullscreen",
  },
  title: "Navigation/Sidebar",
} satisfies Meta<typeof Sidebar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    sections: sampleSections,
  },
};

/** The `pathname` prop sets the current page when the router's pathname is not the URL the visitor sees. */
export const WithPathname: Story = {
  args: {
    pathname: "/installation",
    sections: sampleSections,
  },
};

/**
 * Opens the Advanced section and folds Components away. It ends with
 * Advanced open and Components closed.
 */
export const Demo: Story = {
  args: { sections: sampleSections },
  parameters: { demo: { durationMs: 6000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const advanced = canvas.getByRole("button", { name: "Advanced" });
    const theming = canvas.getByRole("link", { name: "Theming" });
    await expect(advanced).toHaveAttribute("aria-expanded", "false");
    await expect(theming).not.toBeVisible();
    await demo.click(advanced);
    await expect(advanced).toHaveAttribute("aria-expanded", "true");
    await waitFor(() => expect(theming).toBeVisible());
    await demo.hover(canvas.getByRole("link", { name: "Customization" }));
    const components = canvas.getByRole("button", { name: "Components" });
    await demo.click(components);
    await expect(components).toHaveAttribute("aria-expanded", "false");
    await waitFor(() =>
      expect(canvas.getByRole("link", { name: "Dialog" })).not.toBeVisible(),
    );
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
