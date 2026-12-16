import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { Input } from "./input";

test.describe("Input Visual", () => {
  test("default", async ({ mount }) => {
    const component = await mount(<Input placeholder="Enter text..." />);
    await expectRendered(component);
  });

  test("disabled", async ({ mount }) => {
    const component = await mount(
      <Input disabled placeholder="Disabled input" />,
    );
    await expectRendered(component);
    await expect(component).toBeDisabled();
  });

  test("focus-visible", async ({ mount, page }) => {
    const component = await mount(<Input placeholder="Focus me..." />);
    await component.click();
    await expectRendered(component);
    await expect(component).toBeFocused();
  });

  test("with-value", async ({ mount }) => {
    const component = await mount(
      <Input defaultValue="Hello World" placeholder="Enter text..." />,
    );
    await expectRendered(component);
    await expect(component).toHaveValue("Hello World");
  });
});
