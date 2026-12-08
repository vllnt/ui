import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { KeyboardShortcutsHelp } from "./keyboard-shortcuts-help";

test.describe("KeyboardShortcutsHelp Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <KeyboardShortcutsHelp
        onClose={() => {}}
        open
        shortcuts={[
          { description: "Go to next section", keys: ["ArrowRight"] },
          { description: "Go to previous section", keys: ["ArrowLeft"] },
        ]}
      />,
    );
    await expectRendered(page);

    const dialog = page.getByRole("dialog", { name: "Keyboard Shortcuts" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("Go to next section")).toBeVisible();
    await expect(dialog.getByText("Go to previous section")).toBeVisible();
  });
});
