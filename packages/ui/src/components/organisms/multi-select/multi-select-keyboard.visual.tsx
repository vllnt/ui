import { expect, type Page, test } from "@playwright/experimental-ct-react";

import { MultiSelect } from "./multi-select";

const options = [
  { label: "React", value: "react" },
  { disabled: true, label: "Svelte", value: "svelte" },
  { label: "Vue", value: "vue" },
  { label: "Solid", value: "solid" },
];

async function expectActive(page: Page, name: string) {
  const option = page.getByRole("option", { name });
  await expect(option).toHaveAttribute("data-selected", "true");
  const id = await option.getAttribute("id");
  await expect(page.getByRole("listbox")).toHaveAttribute(
    "aria-activedescendant",
    id ?? "",
  );
}

test.describe("MultiSelect keyboard without search (#960)", () => {
  test("moves, jumps, toggles and closes from the keyboard", async ({
    mount,
    page,
  }) => {
    await mount(
      <div className="w-80 p-6">
        <MultiSelect aria-label="Frameworks" options={options} />
      </div>,
    );
    const trigger = page.getByRole("combobox", { name: "Frameworks" });
    const list = page.getByRole("listbox");

    await page.keyboard.press("Tab");
    await expect(trigger).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(list).toBeFocused();
    await expect(list).toHaveCSS("box-shadow", /rgb.* 0px 0px 0px 2px inset/);
    await expect(
      page.getByRole("listbox", { name: "Frameworks" }),
    ).toBeFocused();
    await expectActive(page, "React");

    await page.keyboard.press("ArrowDown");
    await expectActive(page, "Vue");
    await page.keyboard.press("ArrowUp");
    await expectActive(page, "React");
    await page.keyboard.press("End");
    await expectActive(page, "Solid");
    await page.keyboard.press("Home");
    await expectActive(page, "React");

    await page.keyboard.press("Enter");
    await expect(page.getByRole("option", { name: "React" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.keyboard.press("End");
    await page.keyboard.press(" ");
    await expect(page.getByRole("option", { name: "Solid" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.keyboard.press(" ");
    await expect(page.getByRole("option", { name: "Solid" })).toHaveAttribute(
      "aria-selected",
      "false",
    );
    await expect(list).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(list).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(trigger).toContainText("React");
  });

  test("keeps the search field in charge when searchable", async ({
    mount,
    page,
  }) => {
    await mount(
      <div className="w-80 p-6">
        <MultiSelect aria-label="Frameworks" options={options} searchable />
      </div>,
    );
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    const search = page.getByRole("combobox", { name: "Search options" });
    await expect(search).toBeFocused();

    await page.keyboard.press("End");
    await expect(page.getByRole("option", { name: "Solid" })).toHaveAttribute(
      "data-selected",
      "true",
    );
    await page.keyboard.press("Enter");
    await expect(page.getByRole("option", { name: "Solid" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.getByRole("listbox")).not.toHaveAttribute("tabindex");
    await expect(search).toBeFocused();
  });
});
