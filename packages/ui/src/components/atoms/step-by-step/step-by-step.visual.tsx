import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { Step, StepByStep } from "./step-by-step";

test.describe("StepByStep Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <StepByStep title="Getting Started">
        <Step title="Install dependencies">Run npm install to get started.</Step>
        <Step title="Configure settings">Update your config file.</Step>
      </StepByStep>,
    );
    await expectRendered(page);

    await expect(
      page.getByRole("heading", { name: "Getting Started" }),
    ).toBeVisible();
    await expect(page.getByText("Install dependencies")).toBeVisible();
    await expect(page.getByText("Update your config file.")).toBeVisible();
  });
});
