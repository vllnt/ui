import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "./collapsible";

test.describe("Collapsible Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <Collapsible className="w-[320px]">
        <CollapsibleTrigger>Toggle list</CollapsibleTrigger>
        <CollapsibleContent>
          <p>radix-ui/primitives</p>
        </CollapsibleContent>
      </Collapsible>,
    );
    await expectRendered(page);

    const trigger = page.getByRole("button", { name: "Toggle list" });
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByText("radix-ui/primitives")).toBeHidden();
    await trigger.click();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByText("radix-ui/primitives")).toBeVisible();
  });
});
