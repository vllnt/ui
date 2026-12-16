import { expect } from "@playwright/experimental-ct-react";
import { test } from "../../../../playwright/ct";

import { Button } from "../button/button";

import { AnimatedTooltip } from "./animated-tooltip";

const FORMATTING = [
  { hint: "Bold (Ctrl+B)", label: "Bold" },
  { hint: "Italic (Ctrl+I)", label: "Italic" },
];

test.describe("AnimatedTooltip describes its trigger (issue #1053)", () => {
  test("a focused trigger has the tooltip text as its description, and Escape hides it", async ({
    mount,
    page,
  }) => {
    await mount(
      <div className="p-16">
        <AnimatedTooltip content="Copy to clipboard">
          <button type="button">Copy</button>
        </AnimatedTooltip>
      </div>,
    );
    const trigger = page.getByRole("button", { name: "Copy" });

    await page.keyboard.press("Tab");
    await expect(trigger).toBeFocused();
    await expect(page.getByRole("tooltip")).toHaveText("Copy to clipboard");
    await expect(trigger).toHaveAccessibleDescription("Copy to clipboard");

    await page.keyboard.press("Escape");
    await expect(page.getByRole("tooltip")).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await expect(trigger).not.toHaveAttribute("aria-describedby");
  });

  test("each trigger is described by its own tooltip, and keeps its own description", async ({
    mount,
    page,
  }) => {
    await mount(
      <div className="flex gap-2 p-16">
        {FORMATTING.map(({ hint, label }) => (
          <AnimatedTooltip content={hint} key={label}>
            <Button variant="outline">{label}</Button>
          </AnimatedTooltip>
        ))}
        <span id="link-note">Opens a dialog.</span>
        <AnimatedTooltip content="Insert link (Ctrl+K)">
          <button aria-describedby="link-note" type="button">
            Link
          </button>
        </AnimatedTooltip>
      </div>,
    );

    for (const { hint, label } of FORMATTING) {
      await page.keyboard.press("Tab");
      const trigger = page.getByRole("button", { name: label });
      await expect(trigger).toBeFocused();
      await expect(page.getByRole("tooltip")).toHaveCount(1);
      await expect(trigger).toHaveAccessibleDescription(hint);
    }

    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Link" })).toHaveAccessibleDescription(
      "Opens a dialog. Insert link (Ctrl+K)",
    );
  });
});
