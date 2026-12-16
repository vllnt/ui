import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor, within } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import {
  SidebarProvider,
  useSidebar,
} from "../../atoms/sidebar-provider/sidebar-provider";
import { NavbarSaas } from "./navbar-saas";

const meta = {
  args: {
    brand: "Acme Inc",
    navItems: [
      { href: "/", title: "Home" },
      { href: "/docs", title: "Docs" },
      { href: "/blog", title: "Blog" },
    ],
  },
  component: NavbarSaas,
  decorators: [
    (Story) => (
      <SidebarProvider>
        <Story />
      </SidebarProvider>
    ),
  ],
  title: "Navigation/NavbarSaas",
} satisfies Meta<typeof NavbarSaas>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

const SIDEBAR_ID = "navbar-saas-demo-sidebar";

/** The panel the navbar's toggle controls, open while the sidebar is. */
function DemoSidebar() {
  const { open } = useSidebar();
  return (
    <nav
      aria-label="Sidebar"
      className="w-56 border-r p-4"
      hidden={!open}
      id={SIDEBAR_ID}
    >
      <ul className="space-y-2 text-sm">
        <li>
          <a href="#getting-started">Getting started</a>
        </li>
        <li>
          <a href="#components">Components</a>
        </li>
        <li>
          <a href="#theming">Theming</a>
        </li>
      </ul>
    </nav>
  );
}

/**
 * Opens the sidebar from the navbar toggle, points at a link in it, then
 * closes it again. It ends with the sidebar closed and the toggle collapsed.
 */
export const Demo: Story = {
  args: { sidebarId: SIDEBAR_ID },
  parameters: { demo: { durationMs: 5500 } },
  play: demoPlay(async (demo, { canvas }) => {
    const toggle = canvas.getByRole("button", { name: "Open sidebar" });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await demo.click(toggle);
    await expect(toggle).toHaveAccessibleName("Close sidebar");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    const sidebar = canvas.getByRole("navigation", { name: "Sidebar" });
    await demo.hover(within(sidebar).getByRole("link", { name: "Components" }));
    await demo.click(toggle);
    await waitFor(() =>
      expect(canvas.queryByRole("navigation", { name: "Sidebar" })).toBeNull(),
    );
    await expect(toggle).toHaveAccessibleName("Open sidebar");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
  }),
  render: (args) => (
    <div className="flex min-h-80 flex-col">
      <NavbarSaas {...args} />
      <div className="flex flex-1">
        <DemoSidebar />
        <main className="flex-1 p-4 text-sm text-muted-foreground">
          Page content
        </main>
      </div>
    </div>
  ),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
