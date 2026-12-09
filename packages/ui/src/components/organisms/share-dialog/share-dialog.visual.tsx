import { expect } from "@playwright/experimental-ct-react";
import type { Locator } from "playwright/test";

import { expectRendered, test } from "../../../../playwright/ct";

import { ShareDialogPreview } from "./share-dialog.visual.fixture";

test.describe("ShareDialog Visual", () => {
  const activationMethods = [
    { activate: (button: Locator) => button.click(), input: "pointer" },
    { activate: (button: Locator) => button.press("Enter"), input: "keyboard" },
  ];

  for (const { activate, input } of activationMethods) {
    test(`copies and shares to the selected platform by ${input}`, async ({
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

      await activate(dialog.getByRole("button", { name: "Copy link" }));
      expect(
        await calls.evaluate(({ copied }) => copied),
        "the clipboard receives the current page title and URL",
      ).toEqual([`${await page.title()} - ${page.url()}`]);

      await activate(dialog.getByRole("button", { name: "Example" }));
      expect(
        await calls.evaluate(({ opened }) => opened),
        "only the selected platform's share URL opens",
      ).toEqual([`/share?url=${encodeURIComponent(page.url())}`]);
    });
  }
});
