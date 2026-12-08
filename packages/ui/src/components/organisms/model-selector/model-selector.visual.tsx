import { expect } from "@playwright/experimental-ct-react";
import { expectRendered, test } from "../../../../playwright/ct";

import { ModelSelector } from "./model-selector";
import { OpenModelSelector } from "./model-selector.visual.fixture";

test.describe("ModelSelector Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <ModelSelector
        models={[{ id: "model-a", name: "Model A" }]}
        onOpenChange={() => {}}
        open
      />,
    );
    await expectRendered(page);

    await expect(page.getByRole("option", { name: "Model A" })).toBeVisible();
  });
});

test.describe("ModelSelector names in Chromium", () => {
  test("names the list Models and the field Search models", async ({
    mount,
    page,
  }) => {
    await mount(<OpenModelSelector />);
    await expect(page.getByRole("option")).toHaveCount(2);

    const client = await page.context().newCDPSession(page);
    await client.send("Accessibility.enable");
    const namesOf = async (role: string): Promise<string[]> => {
      const { nodes } = await client.send("Accessibility.getFullAXTree");
      return nodes
        .filter((node) => !node.ignored && node.role?.value === role)
        .map((node) => String(node.name?.value ?? ""));
    };

    await expect.poll(() => namesOf("listbox")).toEqual(["Models"]);
    await expect.poll(() => namesOf("combobox")).toEqual(["Search models"]);
  });
});
