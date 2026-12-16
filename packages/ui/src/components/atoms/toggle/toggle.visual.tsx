import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { Toggle } from "./toggle";

test.describe("Toggle Visual", () => {
  test("default", async ({ mount }) => {
    const component = await mount(<Toggle aria-label="Toggle bold">B</Toggle>);
    await expectRendered(component);

    await expect(component).toHaveAttribute("aria-pressed", "false");
    await component.click();
    await expect(component).toHaveAttribute("aria-pressed", "true");
  });

  test("size-lg", async ({ mount }) => {
    const component = await mount(
      <Toggle aria-label="Toggle bold" size="lg">
        B
      </Toggle>,
    );
    await expectRendered(component);

    await expect(component).toHaveAttribute("aria-pressed", "false");
  });

  test("size-sm", async ({ mount }) => {
    const component = await mount(
      <Toggle aria-label="Toggle bold" size="sm">
        B
      </Toggle>,
    );
    await expectRendered(component);

    await expect(component).toHaveAttribute("aria-pressed", "false");
  });

  test("variant-outline", async ({ mount }) => {
    const component = await mount(
      <Toggle aria-label="Toggle bold" variant="outline">
        B
      </Toggle>,
    );
    await expectRendered(component);

    await expect(component).toHaveAttribute("aria-pressed", "false");
  });
});
