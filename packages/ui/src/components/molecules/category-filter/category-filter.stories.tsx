import { createContext, use, useState } from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay, stayOnPage } from "../../../../.storybook/demo";
import { type UIAdapter, UIProvider } from "../../../lib/ui-adapter";

import { CategoryFilter, type CategoryFilterProps } from "./category-filter";

const meta = {
  args: {
    categories: ["example"],
    lang: "en",
  },
  component: CategoryFilter,
  title: "Form/CategoryFilter",
} satisfies Meta<typeof CategoryFilter>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

const DemoPath = createContext("/en/illustration");
const demoAdapter: UIAdapter = { usePathname: () => use(DemoPath) };

function CategoryFilterDemo(args: CategoryFilterProps) {
  const [path, setPath] = useState("/en/illustration");

  return (
    <DemoPath value={path}>
      <UIProvider adapter={demoAdapter}>
        <div onClickCapture={stayOnPage((url) => setPath(url.pathname))}>
          <CategoryFilter {...args} />
        </div>
      </UIProvider>
    </DemoPath>
  );
}

export const Demo: Story = {
  args: { categories: ["illustration", "photo essays", "typography"] },
  parameters: { demo: { durationMs: 4500 } },
  play: demoPlay(async (demo, { canvas }) => {
    const photoEssays = canvas.getByRole("link", { name: "Photo essays" });
    await expect(photoEssays).toHaveAttribute("href", "/en/photo-essays");
    await expect(
      canvas.queryByRole("link", { name: "Illustration" }),
    ).toBeNull();

    await demo.click(photoEssays);
    await expect(
      canvas.queryByRole("link", { name: "Photo essays" }),
    ).toBeNull();
    await expect(
      canvas.getByRole("link", { name: "Illustration" }),
    ).toBeVisible();

    await demo.click(canvas.getByRole("link", { name: "Typography" }));
    await expect(canvas.queryByRole("link", { name: "Typography" })).toBeNull();
    await expect(canvas.getByText("Typography")).toBeVisible();
    await expect(
      canvas.getByRole("link", { name: "Photo essays" }),
    ).toBeVisible();
  }),
  render: (args) => <CategoryFilterDemo {...args} />,
  tags: ["demo", "visual-skip"],
};
