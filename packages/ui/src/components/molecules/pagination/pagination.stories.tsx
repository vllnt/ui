// manual
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay, stayOnPage } from "../../../../.storybook/demo";

import { Pagination } from "./pagination";

const meta = {
  args: {
    baseUrl: "/blog",
    currentPage: 3,
    totalPages: 10,
  },
  component: Pagination,
  title: "Navigation/Pagination",
} satisfies Meta<typeof Pagination>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Keeps the page in state: a link click shows its page in place. */
function PaginationDemo() {
  const [page, setPage] = useState(3);
  return (
    <div
      onClickCapture={stayOnPage((url) => {
        setPage(Number(url.searchParams.get("page") ?? page));
      })}
    >
      <Pagination baseUrl="/blog" currentPage={page} totalPages={10} />
    </div>
  );
}

/** Goes from page 3 to page 4, then Next to page 5, without leaving the frame. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 4500 } },
  play: demoPlay(async (demo, { canvas }) => {
    await demo.click(canvas.getByRole("link", { name: "4" }));
    await expect(canvas.getByRole("link", { name: "4" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await demo.click(canvas.getByRole("link", { name: "Next" }));
    await expect(canvas.getByRole("link", { name: "5" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  }),
  render: () => <PaginationDemo />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
