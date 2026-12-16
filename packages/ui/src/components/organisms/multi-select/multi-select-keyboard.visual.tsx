import { expect } from "@playwright/experimental-ct-react";
import { test } from "../../../../playwright/ct";
import type { Locator, Page } from "playwright/test";

import { MultiSelect } from "./multi-select";

const options = [
  { label: "React", value: "react" },
  { disabled: true, label: "Svelte", value: "svelte" },
  { label: "Vue", value: "vue" },
  { label: "Solid", value: "solid" },
];

async function expectActive(page: Page, name: string) {
  const option = page.getByRole("option", { exact: true, name });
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

const many = Array.from({ length: 30 }, (_, index) => ({
  label: `Option ${index + 1}`,
  value: `option-${index + 1}`,
}));

/** Width of the list's focus ring, `ring-2`. */
const RING = 2;

/** A rounded element box as `[top, right, bottom, left]`. */
type Box = [number, number, number, number];

/**
 * Reads the list's box and the highlighted option's box once the popover's
 * enter animation has settled.
 *
 * @param page - The page under test.
 * @returns Both boxes as `[top, right, bottom, left]`, in the page.
 */
async function settledBoxes(page: Page): Promise<{ list: Box; row: Box }> {
  const read = () =>
    page.evaluate(() => {
      const list = document.querySelector("[cmdk-list]");
      const row = list?.querySelector("[cmdk-item][data-selected='true']");
      const box = (element?: Element | null): Box | undefined => {
        const rect = element?.getBoundingClientRect();
        return rect
          ? [
              Math.round(rect.top),
              Math.round(rect.right),
              Math.round(rect.bottom),
              Math.round(rect.left),
            ]
          : undefined;
      };
      return { list: box(list), row: box(row) };
    });
  let last = await read();
  await expect(async () => {
    const now = await read();
    const same = JSON.stringify(now) === JSON.stringify(last);
    last = now;
    expect(same).toBe(true);
  }).toPass({ intervals: [100] });
  const { list, row } = last;
  if (!list || !row) {
    throw new Error("The list or its highlighted option is missing");
  }
  return { list, row };
}

/**
 * Checks that the highlighted option leaves the inset ring clear on all four sides.
 *
 * @param page - The page under test.
 */
async function expectRingClear(page: Page) {
  const { list, row } = await settledBoxes(page);
  const [top, right, bottom, left] = list;
  const [rowTop, rowRight, rowBottom, rowLeft] = row;
  expect(rowTop).toBeGreaterThanOrEqual(top + RING);
  expect(rowRight).toBeLessThanOrEqual(right - RING);
  expect(rowBottom).toBeLessThanOrEqual(bottom - RING);
  expect(rowLeft).toBeGreaterThanOrEqual(left + RING);
}

test.describe("MultiSelect long list (#1013)", () => {
  for (const searchable of [false, true]) {
    test(`End right after opening shows the last option whole (searchable: ${searchable})`, async ({
      mount,
      page,
    }) => {
      await mount(
        <div className="w-80 p-6">
          <MultiSelect
            aria-label="Options"
            options={many}
            searchable={searchable}
          />
        </div>,
      );
      await page.keyboard.press("Tab");
      await page.keyboard.press("Enter");
      await expect(
        searchable
          ? page.getByRole("combobox", { name: "Search options" })
          : page.getByRole("listbox"),
      ).toBeFocused();
      await page.keyboard.press("End");
      const option = page.getByRole("option", {
        exact: true,
        name: "Option 30",
      });
      await expect(option).toHaveAttribute("data-selected", "true");
      const { list, row } = await settledBoxes(page);
      expect(row[0]).toBeGreaterThanOrEqual(list[0]);
      expect(row[2]).toBeLessThanOrEqual(list[2]);
    });
  }

  test("keeps the list's focus ring clear at Home and End", async ({
    mount,
    page,
  }) => {
    await mount(
      <div className="w-80 p-6">
        <MultiSelect aria-label="Options" options={many} />
      </div>,
    );
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("listbox")).toHaveCSS(
      "box-shadow",
      /rgb.* 0px 0px 0px 2px inset/,
    );
    await page.keyboard.press("End");
    await expectActive(page, "Option 30");
    await expectRingClear(page);
    await page.keyboard.press("Home");
    await expectActive(page, "Option 1");
    await expectRingClear(page);
  });
});

const fruits = [
  { label: "Alpha", value: "a1" },
  { label: "Alpha", value: "a2" },
  { label: "Beta", value: "beta" },
  { label: "Blueberry", value: "blueberry" },
  { label: "Dragon fruit", value: "dragon" },
];

/** Waits until the option is highlighted and the list names it as active. */
async function expectActiveOption(page: Page, option: Locator) {
  await expect(option).toHaveAttribute("data-selected", "true");
  const id = await option.getAttribute("id");
  expect(id).toBeTruthy();
  await expect(page.getByRole("listbox")).toHaveAttribute(
    "aria-activedescendant",
    id ?? "",
  );
}

test.describe("MultiSelect without search, follow-ups (#1010)", () => {
  test("reaches both options that share a label, and jumps by typed letters", async ({
    mount,
    page,
  }) => {
    await mount(
      <div className="w-80 p-6">
        <MultiSelect aria-label="Fruits" options={fruits} />
      </div>,
    );
    const list = page.getByRole("listbox");
    const alphas = page.getByRole("option", { name: "Alpha" });
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(list).toBeFocused();
    await expectActiveOption(page, alphas.first());

    await page.keyboard.press("ArrowDown");
    await expectActiveOption(page, alphas.nth(1));
    await page.keyboard.press("End");
    await expectActiveOption(
      page,
      page.getByRole("option", { name: "Dragon fruit" }),
    );
    await page.keyboard.press("Home");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await expectActiveOption(page, page.getByRole("option", { name: "Beta" }));

    await page.keyboard.press("b");
    await expectActiveOption(
      page,
      page.getByRole("option", { name: "Blueberry" }),
    );
    await page.keyboard.press("b");
    await expectActiveOption(page, page.getByRole("option", { name: "Beta" }));
    // Keys within 500 ms extend the prefix ("bbd" matches nothing), so wait
    // for it to clear before typing a new one.
    await page.waitForTimeout(600);
    await page.keyboard.type("dr", { delay: 50 });
    await expectActiveOption(
      page,
      page.getByRole("option", { name: "Dragon fruit" }),
    );
  });

  test("updates aria-selected and aria-activedescendant on toggle", async ({
    mount,
    page,
  }) => {
    await mount(
      <div className="w-80 p-6">
        <MultiSelect aria-label="Fruits" options={fruits} />
      </div>,
    );
    const list = page.getByRole("listbox");
    const second = page.getByRole("option", { name: "Alpha" }).nth(1);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(list).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expectActiveOption(page, second);
    await expect(list).toMatchAriaSnapshot(`
      - listbox "Fruits":
        - group:
          - option "Alpha" [selected=false]
          - option "Alpha" [selected=false]
          - option "Beta" [selected=false]
          - option "Blueberry" [selected=false]
          - option "Dragon fruit" [selected=false]
    `);

    await page.keyboard.press(" ");
    await expect(list).toMatchAriaSnapshot(`
      - listbox "Fruits":
        - group:
          - option "Alpha" [selected=false]
          - option "Alpha" [selected]
          - option "Beta" [selected=false]
          - option "Blueberry" [selected=false]
          - option "Dragon fruit" [selected=false]
    `);
    await expectActiveOption(page, second);

    await page.keyboard.press("Enter");
    await expect(second).toHaveAttribute("aria-selected", "false");
    await expectActiveOption(page, second);
  });
});
