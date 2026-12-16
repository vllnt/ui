import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "./resizable";

test.describe("ResizableHandle Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <ResizablePanelGroup
        className="min-h-[200px] max-w-md rounded-lg border"
        direction="horizontal"
      >
        <ResizablePanel defaultSize="50%">
          <span>Panel One</span>
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel defaultSize="50%">
          <span>Panel Two</span>
        </ResizablePanel>
      </ResizablePanelGroup>,
    );
    await expectRendered(page);

    await expect(page.getByText("Panel One")).toBeVisible();
    await expect(page.getByText("Panel Two")).toBeVisible();
    await expect(page.getByRole("separator")).toBeVisible();
  });
});
