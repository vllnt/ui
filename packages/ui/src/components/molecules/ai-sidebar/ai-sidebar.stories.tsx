import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor, within } from "storybook/test";

import { demoPlay, entered } from "../../../../.storybook/demo";

import {
  AISidebar,
  AISidebarClose,
  AISidebarContent,
  AISidebarFooter,
  AISidebarHeader,
  AISidebarProvider,
  AISidebarTitle,
  AISidebarTrigger,
} from "./ai-sidebar";

const meta = {
  args: {
    defaultOpen: true,
    defaultPosition: "right",
  },
  argTypes: {
    defaultPosition: {
      control: "select",
      options: ["left", "right"],
    },
  },
  component: AISidebarProvider,
  title: "AI/AISidebar",
} satisfies Meta<typeof AISidebarProvider>;

export default meta;
type Story = StoryObj<typeof meta>;

const Frame = ({ children }: { children: React.ReactNode }): React.ReactNode => (
  <div className="relative h-[480px] w-full overflow-hidden rounded-xl border bg-muted/30">
    {children}
  </div>
);

export const Default: Story = {
  render: (args) => (
    <AISidebarProvider {...args}>
      <Frame>
        <AISidebarTrigger />
        <AISidebar className="!absolute">
          <AISidebarHeader>
            <AISidebarTitle>AI Assistant</AISidebarTitle>
            <AISidebarClose />
          </AISidebarHeader>
          <AISidebarContent>
            <p className="text-sm text-muted-foreground">
              Ask anything about this document.
            </p>
            <p className="text-sm text-foreground">
              I can help you summarize, draft, or refactor.
            </p>
          </AISidebarContent>
          <AISidebarFooter>
            <p className="text-xs text-muted-foreground">Composer goes here…</p>
          </AISidebarFooter>
        </AISidebar>
      </Frame>
    </AISidebarProvider>
  ),
};

export const LeftSide: Story = {
  args: {
    defaultPosition: "left",
  },
  render: (args) => (
    <AISidebarProvider {...args}>
      <Frame>
        <AISidebar className="!absolute">
          <AISidebarHeader>
            <AISidebarTitle>AI Assistant</AISidebarTitle>
            <AISidebarClose />
          </AISidebarHeader>
          <AISidebarContent>
            <p className="text-sm text-muted-foreground">Anchored to the left edge.</p>
          </AISidebarContent>
        </AISidebar>
      </Frame>
    </AISidebarProvider>
  ),
};

export const Closed: Story = {
  args: {
    defaultOpen: false,
  },
  render: (args) => (
    <AISidebarProvider {...args}>
      <Frame>
        <AISidebarTrigger />
        <AISidebar className="!absolute">
          <AISidebarHeader>
            <AISidebarTitle>AI Assistant</AISidebarTitle>
            <AISidebarClose />
          </AISidebarHeader>
          <AISidebarContent>
            <p className="text-sm text-muted-foreground">
              Click the trigger to open.
            </p>
          </AISidebarContent>
        </AISidebar>
      </Frame>
    </AISidebarProvider>
  ),
};

/**
 * Opens the assistant from its trigger, closes it and opens it again. It
 * ends with the assistant open.
 */
export const Demo: Story = {
  args: { defaultOpen: false },
  parameters: { demo: { durationMs: 6500 } },
  play: demoPlay(async (demo, { canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Open AI assistant" });
    await demo.click(trigger);
    const panel = await entered(canvas.getByRole("complementary", { name: "AI Assistant" }));
    await expect(panel).toHaveAttribute("data-state", "open");
    await demo.click(within(panel).getByRole("button", { name: "Close assistant" }));
    await waitFor(() => expect(canvas.queryByRole("complementary")).toBeNull());
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await demo.click(trigger);
    await expect(
      await entered(canvas.getByRole("complementary", { name: "AI Assistant" })),
    ).toHaveAttribute("data-state", "open");
  }),
  render: Closed.render,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
