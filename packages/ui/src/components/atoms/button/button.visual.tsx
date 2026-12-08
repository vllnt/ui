import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { Button } from "./button";
import { UnstyledButton } from "./unstyled-button";

test.describe("Button Visual", () => {
  test("default", async ({ mount }) => {
    const component = await mount(<Button>Test</Button>);
    await expectRendered(component);
  });

  test("size-icon", async ({ mount }) => {
    const component = await mount(<Button size="icon">T</Button>);
    await expectRendered(component);
  });

  test("size-lg", async ({ mount }) => {
    const component = await mount(<Button size="lg">Test</Button>);
    await expectRendered(component);
  });

  test("size-sm", async ({ mount }) => {
    const component = await mount(<Button size="sm">Test</Button>);
    await expectRendered(component);
  });

  test("variant-destructive", async ({ mount }) => {
    const component = await mount(<Button variant="destructive">Test</Button>);
    await expectRendered(component);
  });

  test("variant-ghost", async ({ mount }) => {
    const component = await mount(<Button variant="ghost">Test</Button>);
    await expectRendered(component);
  });

  test("variant-link", async ({ mount }) => {
    const component = await mount(<Button variant="link">Test</Button>);
    await expectRendered(component);
  });

  test("variant-outline", async ({ mount }) => {
    const component = await mount(<Button variant="outline">Test</Button>);
    await expectRendered(component);
  });

  test("variant-secondary", async ({ mount }) => {
    const component = await mount(<Button variant="secondary">Test</Button>);
    await expectRendered(component);
  });

  test("disabled", async ({ mount }) => {
    const component = await mount(<Button disabled>Disabled</Button>);
    await expectRendered(component);
    await expect(component).toBeDisabled();
  });

  test("focus-visible", async ({ mount, page }) => {
    const component = await mount(<Button>Focus Me</Button>);
    await page.keyboard.press("Tab");
    await expectRendered(component);
    await expect(component).toBeFocused();
  });

  test("variant-unstyled", async ({ mount }) => {
    const component = await mount(
      <Button className="border border-dashed px-3 py-1" variant="unstyled">
        Test
      </Button>,
    );
    await expectRendered(component);
  });
  test("unstyled-button", async ({ mount }) => {
    const component = await mount(
      <UnstyledButton className="rounded-sm border border-dashed px-3 py-1">
        A
      </UnstyledButton>,
    );
    await expectRendered(component);
  });
});
