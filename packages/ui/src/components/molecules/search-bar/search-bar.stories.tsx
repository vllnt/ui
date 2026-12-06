import * as React from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor, within } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { SearchBar } from "./search-bar";

const meta = {
  component: SearchBar,
  title: "Form/SearchBar",
} satisfies Meta<typeof SearchBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const POSTS = [
  "Grid layouts in practice",
  "Theming with tokens",
  "Flex layouts for toolbars",
  "Writing accessible forms",
];

function SearchablePosts() {
  const [query, setQuery] = React.useState("");
  const [searches, setSearches] = React.useState(0);
  const matches = POSTS.filter((post) =>
    post.toLowerCase().includes(query.toLowerCase()),
  );
  const search = (nextQuery: string): void => {
    setQuery(nextQuery);
    setSearches((count) => count + 1);
  };
  return (
    <div className="flex w-96 flex-col gap-3">
      <SearchBar onSearch={search} />
      <p className="text-xs text-muted-foreground" role="status">
        Searches run: {searches}
      </p>
      <ul aria-label="Posts" className="space-y-1 text-sm">
        {matches.map((post) => (
          <li key={post}>{post}</li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Types "layouts": once typing pauses, the list narrows to the two layout
 * posts and one search has run. Search then runs the query again at once, so
 * the count reaches two. It ends on the filtered list.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 5500 } },
  play: demoPlay(async (demo, { canvas }) => {
    const posts = within(canvas.getByRole("list", { name: "Posts" }));
    await expect(posts.getAllByRole("listitem")).toHaveLength(4);
    await demo.type(
      canvas.getByRole("textbox", { name: "Search posts..." }),
      "layouts",
    );
    await waitFor(() => expect(posts.getAllByRole("listitem")).toHaveLength(2));
    const status = canvas.getByRole("status");
    await expect(status).toHaveTextContent("Searches run: 1");
    await demo.click(canvas.getByRole("button", { name: "Search" }));
    await expect(status).toHaveTextContent("Searches run: 2");
    await expect(posts.getByText("Grid layouts in practice")).toBeVisible();
    await expect(posts.getByText("Flex layouts for toolbars")).toBeVisible();
    await expect(posts.queryByText("Theming with tokens")).toBeNull();
  }),
  render: () => <SearchablePosts />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};

/**
 * Typing commits the trimmed query once typing pauses; Enter commits it at
 * once.
 */
export const TypeAndSubmit: Story = {
  args: { onSearch: fn() },
  play: async ({ args, canvas, userEvent }) => {
    const field = canvas.getByRole("textbox", { name: "Search posts..." });
    await userEvent.type(field, "  hooks  ");
    await expect(args.onSearch).not.toHaveBeenCalled();
    await waitFor(() => expect(args.onSearch).toHaveBeenCalledWith("hooks"));
    await userEvent.clear(field);
    await userEvent.type(field, "react{Enter}");
    await expect(args.onSearch).toHaveBeenLastCalledWith("react");
    // Wait past the 300 ms debounce: Enter already searched, so the debounce
    // must not emit "react" a second time (#1097).
    await sleep(600);
    await expect(args.onSearch).toHaveBeenCalledTimes(2);
    await expect(args.onSearch).toHaveBeenNthCalledWith(1, "hooks");
    await expect(args.onSearch).toHaveBeenNthCalledWith(2, "react");
    await expect(field).toHaveValue("react");
  },
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};
