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

  test("uses native keyboard and form behavior", async ({ mount, page }) => {
    const component = await mount(
      <div>
        <form id="settings">
          <label>
            Display name
            <input defaultValue="Original" name="displayName" />
          </label>
        </form>
        <Button form="settings" name="action" type="submit" value="save">
          Save changes
        </Button>
        <Button disabled form="settings" type="submit">
          Unavailable
        </Button>
        <Button form="settings" type="reset">
          Reset name
        </Button>
        <Button form="settings">Save by browser default</Button>
      </div>,
    );
    const form = component.locator("form");
    await form.evaluate((element) => {
      if (!(element instanceof HTMLFormElement)) throw new Error("Expected a form");
      element.dataset.submissions = "0";
      element.addEventListener("submit", (event) => {
        event.preventDefault();
        const data = new FormData(element, event.submitter);
        element.dataset.submissions = String(Number(element.dataset.submissions) + 1);
        element.dataset.action = String(data.get("action"));
      });
    });

    const save = component.getByRole("button", { name: "Save changes" });
    await save.focus();
    await page.keyboard.press("Enter");
    await expect(form).toHaveAttribute("data-submissions", "1");
    await expect(form).toHaveAttribute("data-action", "save");
    await page.keyboard.press("Space");
    await expect(form).toHaveAttribute("data-submissions", "2");
    await page.keyboard.press("Tab");
    await expect(component.getByRole("button", { name: "Reset name" })).toBeFocused();

    const name = component.getByRole("textbox", { name: "Display name" });
    await name.fill("Changed");
    await component.getByRole("button", { name: "Reset name" }).press("Enter");
    await expect(name).toHaveValue("Original");
    const browserDefault = component.getByRole("button", { name: "Save by browser default" });
    await expect(browserDefault).not.toHaveAttribute("type");
    await browserDefault.press("Enter");
    await expect(form).toHaveAttribute("data-submissions", "3");
    await expect(form).toHaveAttribute("data-action", "null");
  });

  test("activates a slotted link with Enter and leaves Space to the browser", async ({ mount, page }) => {
    const component = await mount(
      <Button asChild>
        <a href="#settings">Settings</a>
      </Button>,
    );
    await expect(component).toHaveRole("link");
    await component.focus();
    await page.keyboard.press("Space");
    await expect(page).not.toHaveURL(/#settings$/);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#settings$/);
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
