import * as React from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor, within } from "storybook/test";

import { demoPlay, entered } from "../../../../.storybook/demo";

import { SearchDialog, type SearchItem } from "./search-dialog";

function createItem(
  id: string,
  title: string,
  description: string,
): SearchItem {
  return { description, href: `/components/${id}`, id, title };
}

const items = [
  createItem("button", "Button", "Accessible button primitive."),
  createItem("command", "Command", "Composable command menu."),
];

const meta = {
  args: {
    items: items,
    onSelect: () => {},
  },
  component: SearchDialog,
  title: "Learning/SearchDialog",
} satisfies Meta<typeof SearchDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    items: items,
    onSelect: () => {},
  },
};

export const WithDocs: Story = {
  args: {
    docsSearch: async () => [
      {
        description: "/docs",
        href: "/docs",
        id: "docs",
        snippet: "Install VLLNT UI and configure dark mode.",
        title: "Documentation",
      },
    ],
    searchPlaceholder: "Search docs and components...",
  },
};

const DEMO_ITEMS = [
  createItem("button", "Button", "Accessible button primitive."),
  createItem("dialog", "Dialog", "Modal window with a focus trap."),
  createItem("drawer", "Drawer", "Panel that slides in from an edge."),
  createItem("tabs", "Tabs", "Switch between related panels."),
];

const DEMO_DOCS: SearchItem[] = [
  {
    href: "/docs/dialogs",
    id: "dialogs-guide",
    snippet: "Return focus to the trigger when a dialog closes.",
    title: "Dialogs guide",
  },
  {
    href: "/docs/theming",
    id: "theming",
    snippet: "Set the colour tokens for light and dark mode.",
    title: "Theming",
  },
];

async function searchDemoDocs(query: string): Promise<SearchItem[]> {
  const needle = query.toLowerCase();
  return DEMO_DOCS.filter((item) =>
    `${item.title} ${item.snippet ?? ""}`.toLowerCase().includes(needle),
  );
}

function SearchWithResult() {
  const [opened, setOpened] = React.useState("Nothing yet");
  return (
    <div className="flex flex-col items-start gap-3">
      <SearchDialog
        docsSearch={searchDemoDocs}
        items={DEMO_ITEMS}
        onSelect={(item) => {
          setOpened(item.title);
        }}
        searchPlaceholder="Search docs and components..."
      />
      <p className="text-sm text-muted-foreground">Opened: {opened}</p>
    </div>
  );
}

/**
 * Opens the search, types "dialog", which narrows the components to Dialog,
 * switches to the Docs tab and opens the dialogs guide. It ends with the
 * search closed and the guide named as opened.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 8000 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await demo.click(canvas.getByRole("button", { name: /^Search/ }));
    const dialog = await entered(
      await page.findByRole("dialog", { name: "Command Menu" }),
    );
    const search = within(dialog);
    await demo.type(search.getByRole("combobox", { name: "Search" }), "dialog");
    await expect(
      await search.findByRole("option", { name: /^Dialog/ }),
    ).toBeVisible();
    await expect(search.queryByRole("option", { name: /^Button/ })).toBeNull();
    await demo.click(search.getByRole("tab", { name: "Docs" }));
    await expect(search.getByRole("tab", { name: "Docs" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    const guide = await search.findByRole("option", { name: /Dialogs guide/ });
    await demo.click(guide);
    await waitFor(() => expect(page.queryByRole("dialog")).toBeNull());
    await expect(canvas.getByText("Opened: Dialogs guide")).toBeVisible();
  }),
  render: () => <SearchWithResult />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
