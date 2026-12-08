import { expect, test } from "@playwright/experimental-ct-react";

import { StepNavigation } from "./step-navigation";

test.describe("StepNavigation Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <StepNavigation
        canNext
        canPrev
        currentStep={2}
        onNext={() => {}}
        onPrev={() => {}}
        totalSteps={5}
      />,
    );
    await expect(page).toHaveScreenshot("step-navigation-default.png");
  });
});
