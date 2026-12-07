import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { pressStoryKey } from "../../../../.storybook/story-keyboard";
import { type UIAdapter, UIProvider } from "../../../lib/ui-adapter";

import { ViewSwitcher } from "./view-switcher";

const meta = {
  args: {
    defaultKey: "list",
    options: [
      { key: "list", label: "List View" },
      { key: "grid", label: "Grid View" },
      { key: "table", label: "Table View" },
    ],
  },
  component: ViewSwitcher,
  title: "Navigation/ViewSwitcher",
} satisfies Meta<typeof ViewSwitcher>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

// Keep query updates in the current entry so the play leaves no Back stops.
const browserAdapter: UIAdapter = {
  useNavigate: () => (href) => {
    history.replaceState(history.state, "", href);
    window.dispatchEvent(new PopStateEvent("popstate"));
  },
};

/** Arrow keys move the tab stop. Enter selects the view and updates the URL. */
export const SelectViewWithKeyboard: Story = {
  args: { paramName: "storybookView" },
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  play: async ({ canvas, userEvent }) => {
    const list = canvas.getByRole("tab", { name: "List View" });
    const grid = canvas.getByRole("tab", { name: "Grid View" });
    const url = location.href;
    const state: unknown = history.state;
    const initialHistoryLength = history.length;
    try {
      await pressStoryKey(userEvent, "Tab");
      await expect(list).toHaveFocus();

      await pressStoryKey(userEvent, "ArrowRight");
      await expect(grid).toHaveFocus();
      await expect(list).toHaveAttribute("aria-selected", "true");
      await expect(location.href).toBe(url);

      await pressStoryKey(userEvent, "Enter");
      await waitFor(() =>
        expect(grid).toHaveAttribute("aria-selected", "true"),
      );
      await expect(
        new URL(location.href).searchParams.get("storybookView"),
      ).toBe("grid");

      await userEvent.click(list);
      await waitFor(() =>
        expect(list).toHaveAttribute("aria-selected", "true"),
      );
      await expect(
        new URL(location.href).searchParams.has("storybookView"),
      ).toBe(false);
    } finally {
      history.replaceState(state, "", url);
      window.dispatchEvent(new PopStateEvent("popstate"));
    }
    await expect(history.length).toBe(initialHistoryLength);
  },
  render: (args) => (
    <UIProvider adapter={browserAdapter}>
      <ViewSwitcher {...args} />
    </UIProvider>
  ),
  // The play changes focus, URL and selection while Visual Diff would capture it.
  tags: ["visual-skip"],
};
