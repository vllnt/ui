import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { Combobox } from "./combobox";

test.describe("Combobox Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <div className="w-80 p-6">
        <Combobox
          options={[
            { label: "Next.js", value: "next.js" },
            { label: "React", value: "react" },
            { label: "SvelteKit", value: "sveltekit" },
          ]}
          value="react"
        />
      </div>,
    );

    await expectRendered(page);
  });
});

test("rings the trigger and search field while the options use a highlight", async ({
  mount,
  page,
}) => {
  await mount(
    <div className="w-80 p-6">
      <Combobox
        options={[
          { label: "Next.js", value: "next.js" },
          { label: "React", value: "react" },
        ]}
      />
    </div>,
  );

  const trigger = page.locator('button[role="combobox"]');
  await page.keyboard.press("Tab");
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveCSS("box-shadow", /4px/);

  await page.keyboard.press("Enter");
  const search = page.getByRole("combobox", { name: "Search options" });
  await expect(search).toBeFocused();
  await expect(search).toHaveCSS("box-shadow", /4px inset/);

  await search.press("ArrowDown");
  const active = page.getByRole("option", { selected: true });
  await expect(active).toHaveAttribute("data-selected", "true");
  await expect(search).toHaveAttribute("aria-activedescendant", /.+/);
  await expect(active).toHaveAttribute(
    "id",
    (await search.getAttribute("aria-activedescendant")) ?? "",
  );
  await expect(active).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(search).toBeFocused();
});
