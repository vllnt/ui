import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { TableOfContentsPanelPreview } from "./table-of-contents-panel.visual.fixture";

test.describe("TableOfContentsPanel Visual", () => {
  test("open panel lists the sections, the current one and the done ones", async ({
    mount,
    page,
  }) => {
    await mount(<TableOfContentsPanelPreview />);

    await expectRendered(page);

    const panel = page.getByRole("dialog", { name: "Table of Contents" });
    await expect(panel).toBeVisible();
    await expect(panel.getByText("1 / 2 (50%)")).toBeVisible();

    const sections = panel.getByRole("navigation", { name: "Sections" });
    const done = sections.getByRole("button", { name: "Introduction" });
    const current = sections.getByRole("button", { name: /Basics/ });
    await expect(sections.getByRole("button")).toHaveCount(2);
    await expect(done.locator("svg")).toHaveCount(1);
    await expect(current).toContainText("2");
    await expect(current).toHaveClass(/text-primary/);
    await expect(panel.getByRole("button", { name: "Reset Progress" })).toBeVisible();
  });
});
