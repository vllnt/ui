import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { ShareDialogPreview } from "./share-dialog.visual.fixture";

test.describe("ShareDialog Visual", () => {
  test("copies the current page and shares it to the selected platform", async ({
    mount,
    page,
  }) => {
    await mount(<ShareDialogPreview />);
    await expectRendered(page);

    const dialog = page.getByRole("dialog", { name: "Share" });
    await expect(dialog).toBeVisible();

    const calls = await page.evaluateHandle(() => {
      const copied: string[] = [];
      const opened: (string | URL | undefined)[] = [];

      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: (text: string) => {
            copied.push(text);
            return Promise.resolve();
          },
        },
      });
      window.open = (url) => {
        opened.push(url);
        return null;
      };

      return { copied, opened };
    });

    await dialog.getByRole("button", { name: "Copy link" }).click();
    expect(
      await calls.evaluate(({ copied }) => copied),
      "the clipboard receives the current page title and URL",
    ).toEqual([`${await page.title()} - ${page.url()}`]);

    await dialog.getByRole("button", { name: "Example" }).click();
    expect(
      await calls.evaluate(({ opened }) => opened),
      "the selected platform opens its share URL",
    ).toEqual([`/share?url=${encodeURIComponent(page.url())}`]);
  });
});
