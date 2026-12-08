import { expect } from "@playwright/experimental-ct-react";
import { expectRendered, test } from "../../../../playwright/ct";
import type { Locator, Page } from "playwright/test";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "./dropdown-menu";
import {
  AsChildButtonMenu,
  AsChildCheckableMenu,
  SubmenuKeepOpenRadioMenu,
  VirtualFocusMenu,
} from "./dropdown-menu.visual.fixture";

test.describe("DropdownMenu Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<DropdownMenu>Test</DropdownMenu>);
    await expectRendered(page);
  });
});

/**
 * Collects page errors and console errors, so a test can assert there were none.
 *
 * @param page - The page under test.
 * @returns The list the listeners fill.
 */
function collectProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") {
      problems.push(message.text());
    }
  });

  return problems;
}

/**
 * Checks that the menu keeps focus and names `name` as its active item, and
 * that the item shows inside the menu's scrolled box.
 *
 * @param menu - The open menu.
 * @param name - The item that should be highlighted.
 */
async function expectHighlighted(menu: Locator, name: string): Promise<void> {
  const item = menu.getByRole("menuitem", { exact: true, name });
  await expect(menu).toBeFocused();
  await expect(item).toHaveAttribute("data-highlighted", "");
  const id = await item.getAttribute("id");
  expect(id).toBeTruthy();
  await expect(menu).toHaveAttribute("aria-activedescendant", id ?? "");
  const shown = await item.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const frame = element.closest('[role="menu"]')?.getBoundingClientRect();

    return (
      frame !== undefined &&
      box.top >= frame.top - 1 &&
      box.bottom <= frame.bottom + 1
    );
  });
  expect(shown).toBe(true);
}

/**
 * Starts recording every element that takes focus, as "TAG role text".
 *
 * @param page - The page under test.
 * @returns What reads the moves recorded so far.
 */
async function recordFocusMoves(page: Page): Promise<() => string[]> {
  const moves: string[] = [];
  await page.exposeFunction("recordFocusMove", (move: string) => {
    moves.push(move);
  });
  await page.evaluate(() => {
    document.addEventListener(
      "focusin",
      ({ target }) => {
        if (target instanceof HTMLElement) {
          Reflect.apply(Reflect.get(globalThis, "recordFocusMove"), undefined, [
            `${target.tagName} ${target.getAttribute("role") ?? ""}`,
          ]);
        }
      },
      true,
    );
  });

  return () => [...moves];
}

// Real-browser check of `focusModel="virtual"`: the keyboard path at desktop
// and phone widths. No screenshots, so no baselines.
for (const viewport of [
  { height: 800, width: 1280 },
  { height: 844, width: 390 },
]) {
  test.describe(`DropdownMenu focusModel="virtual" at ${viewport.width} px`, () => {
    test.use({ viewport });

    test("keeps focus on the menu while the keyboard moves the highlight", async ({
      mount,
      page,
    }) => {
      const problems = collectProblems(page);
      await mount(<VirtualFocusMenu />);
      const trigger = page.getByRole("button", { name: "Actions" });
      const menu = page.getByRole("menu");

      await trigger.focus();
      await page.keyboard.press("ArrowDown");
      await expect(menu).toBeVisible();
      await expectHighlighted(menu, "Cut");
      const items = menu.getByRole("menuitem");
      await expect(items).toHaveCount(12);
      for (const item of await items.all()) {
        await expect(item).toHaveAttribute("tabindex", "-1");
      }

      await page.keyboard.press("End");
      await expectHighlighted(menu, "Delete");
      expect(
        await menu.evaluate((element) => element.scrollTop),
      ).toBeGreaterThan(0);

      await page.keyboard.press("Home");
      await expectHighlighted(menu, "Cut");

      await page.keyboard.press("r");
      await expectHighlighted(menu, "Rename");
      await expect(
        menu.getByRole("menuitem", { name: "Archive" }),
      ).toHaveAttribute("aria-disabled", "true");
      await page.keyboard.press("ArrowDown");
      await expectHighlighted(menu, "Move");
      await page.keyboard.press("ArrowUp");
      await expectHighlighted(menu, "Rename");

      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");
      await expect(menu).toBeHidden();
      await expect(page.getByRole("status")).toHaveText("Last action: Move");
      await expect(trigger).toBeFocused();

      await page.keyboard.press("Enter");
      await expect(menu).toBeVisible();
      await expect(menu).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(menu).toBeHidden();
      await expect(trigger).toBeFocused();

      expect(problems).toStrictEqual([]);
    });

    test("keeps focus on a submenu while the keyboard and the pointer move in it", async ({
      mount,
      page,
    }) => {
      const problems = collectProblems(page);
      await mount(
        <DropdownMenu>
          <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
          <DropdownMenuContent align="start" focusModel="virtual">
            <DropdownMenuItem>First</DropdownMenuItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>More</DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuItem>One</DropdownMenuItem>
                <DropdownMenuItem>Two</DropdownMenuItem>
                <DropdownMenuItem>Three</DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          </DropdownMenuContent>
        </DropdownMenu>,
      );
      await page.getByRole("button", { name: "Menu" }).focus();
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowRight");
      const menus = page.getByRole("menu");
      await expect(menus).toHaveCount(2);
      const submenu = menus.nth(1);
      await expect(submenu).toBeFocused();
      const moves = await recordFocusMoves(page);

      for (const key of ["ArrowDown", "ArrowDown", "ArrowUp", "End", "Home"]) {
        await page.keyboard.press(key);
      }
      await expectHighlighted(submenu, "One");
      await submenu.getByRole("menuitem", { name: "Two" }).hover();
      await expectHighlighted(submenu, "Two");
      const box = await submenu.boundingBox();
      await page.mouse.move(
        (box?.x ?? 0) + (box?.width ?? 0) + 40,
        (box?.y ?? 0) + (box?.height ?? 0) + 40,
      );
      await expect(submenu).not.toHaveAttribute("aria-activedescendant");
      await expect(submenu).toBeFocused();
      expect(moves()).toStrictEqual([]);

      await page.keyboard.press("ArrowDown");
      await expectHighlighted(submenu, "One");
      await page.keyboard.press("ArrowLeft");
      await expect(menus).toHaveCount(1);
      await expectHighlighted(menus.first(), "More");
      await expect(menus.first()).toBeFocused();
      expect(moves()).toStrictEqual(["DIV menu"]);
      expect(problems).toStrictEqual([]);
    });

    test("never focuses an asChild link item, from the keyboard or a press", async ({
      mount,
      page,
    }) => {
      await mount(
        <DropdownMenu>
          <DropdownMenuTrigger>Links</DropdownMenuTrigger>
          <DropdownMenuContent align="start" focusModel="virtual">
            <DropdownMenuItem asChild>
              <a href="#one">Link one</a>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <a href="#two">Link two</a>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );
      const moves = await recordFocusMoves(page);
      await page.getByRole("button", { name: "Links" }).focus();
      await page.keyboard.press("ArrowDown");
      const menu = page.getByRole("menu");
      await expectHighlighted(menu, "Link one");
      await page.keyboard.press("ArrowDown");
      await expectHighlighted(menu, "Link two");
      const link = menu.getByRole("menuitem", { name: "Link one" });
      await link.hover();
      await page.mouse.down();
      await expect(menu).toBeFocused();
      await page.mouse.up();

      expect(moves().filter((move) => move.startsWith("A "))).toStrictEqual([]);
    });
  });
}

// Follow-ups to the virtual model (#910), and a guard that the default roving
// model keeps its behaviour. No screenshots, so no baselines.
test.describe("DropdownMenu focus model follow-ups", () => {
  test("a click on a filter input in a virtual menu focuses the input", async ({
    mount,
    page,
  }) => {
    const problems = collectProblems(page);
    await mount(
      <DropdownMenu>
        <DropdownMenuTrigger>Filter</DropdownMenuTrigger>
        <DropdownMenuContent align="start" focusModel="virtual">
          <input aria-label="Filter actions" />
          <DropdownMenuItem>Cut</DropdownMenuItem>
          <DropdownMenuItem>Copy</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    await page.getByRole("button", { name: "Filter" }).focus();
    await page.keyboard.press("ArrowDown");
    const menu = page.getByRole("menu");
    await expectHighlighted(menu, "Cut");

    await page.getByRole("textbox", { name: "Filter actions" }).click();
    await expect(
      page.getByRole("textbox", { name: "Filter actions" }),
    ).toBeFocused();
    await expect(menu).toBeVisible();

    await menu.getByRole("menuitem", { name: "Copy" }).hover();
    await page.mouse.down();
    await expect(menu).toBeFocused();
    await page.mouse.up();
    expect(problems).toStrictEqual([]);
  });

  test("switching a virtual menu to roving at runtime lets items take focus again", async ({
    mount,
    page,
  }) => {
    const problems = collectProblems(page);
    const menuWith = (focusModel: "roving" | "virtual") => (
      <DropdownMenu>
        <DropdownMenuTrigger>Switch</DropdownMenuTrigger>
        <DropdownMenuContent align="start" focusModel={focusModel} forceMount>
          <DropdownMenuItem>Cut</DropdownMenuItem>
          <DropdownMenuItem>Copy</DropdownMenuItem>
          <DropdownMenuItem>Paste</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
    const component = await mount(menuWith("virtual"));
    await page.getByRole("button", { name: "Switch" }).focus();
    await page.keyboard.press("ArrowDown");
    const menu = page.getByRole("menu");
    await expectHighlighted(menu, "Cut");

    await component.update(menuWith("roving"));
    await page.keyboard.press("ArrowDown");
    await expect(menu.getByRole("menuitem", { name: "Copy" })).toBeFocused();
    await expect(menu).not.toHaveAttribute("aria-activedescendant");
    expect(problems).toStrictEqual([]);
  });

  test("Tab in a virtual menu closes it and moves focus on from the trigger", async ({
    mount,
    page,
  }) => {
    await mount(
      <div>
        <DropdownMenu>
          <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
          <DropdownMenuContent align="start" focusModel="virtual">
            <DropdownMenuItem>Cut</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <button type="button">After</button>
      </div>,
    );
    await page.getByRole("button", { name: "Menu" }).focus();
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("menu")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("menu")).toBeHidden();
    await expect(page.getByRole("button", { name: "After" })).toBeFocused();
  });

  test("a roving menu focuses each item and any control a click hits", async ({
    mount,
    page,
  }) => {
    const problems = collectProblems(page);
    await mount(
      <DropdownMenu>
        <DropdownMenuTrigger>Roving</DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <input aria-label="Filter actions" />
          <DropdownMenuItem>Cut</DropdownMenuItem>
          <DropdownMenuItem>Copy</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const trigger = page.getByRole("button", { name: "Roving" });
    await trigger.focus();
    await page.keyboard.press("ArrowDown");
    const menu = page.getByRole("menu");
    await expect(menu.getByRole("menuitem", { name: "Cut" })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(menu.getByRole("menuitem", { name: "Copy" })).toBeFocused();
    await expect(menu).not.toHaveAttribute("aria-activedescendant");

    await page.getByRole("textbox", { name: "Filter actions" }).click();
    await expect(
      page.getByRole("textbox", { name: "Filter actions" }),
    ).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
    expect(problems).toStrictEqual([]);
  });
});

// An empty menu has no item to take focus, so focus stays on the trigger or
// the menu. Tab and Shift+Tab must still move on from the trigger.
for (const focusModel of ["roving", "virtual"] as const) {
  for (const opener of ["Enter", "ArrowDown"]) {
    test(`Tab and Shift+Tab from an empty ${focusModel} menu opened with ${opener} move on from the trigger`, async ({
      mount,
      page,
    }) => {
      const problems = collectProblems(page);
      await mount(
        <div>
          <button type="button">Before</button>
          <DropdownMenu>
            <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
            <DropdownMenuContent align="start" focusModel={focusModel} />
          </DropdownMenu>
          <button type="button">After</button>
        </div>,
      );
      const trigger = page.getByRole("button", { name: "Menu" });
      const menu = page.getByRole("menu");
      for (const [key, name] of [
        ["Tab", "After"],
        ["Shift+Tab", "Before"],
      ] as const) {
        await trigger.focus();
        await page.keyboard.press(opener);
        await expect(menu).toBeVisible();
        await page.keyboard.press(key);
        await expect(menu).toBeHidden();
        await expect(page.getByRole("button", { name })).toBeFocused();
      }
      expect(problems).toStrictEqual([]);
    });
  }
}

test("Tab and Shift+Tab from a roving menu with items move on from the trigger", async ({
  mount,
  page,
}) => {
  await mount(
    <div>
      <button type="button">Before</button>
      <DropdownMenu>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem>Cut</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <button type="button">After</button>
    </div>,
  );
  const menu = page.getByRole("menu");
  for (const [key, name] of [
    ["Tab", "After"],
    ["Shift+Tab", "Before"],
  ] as const) {
    await page.getByRole("button", { name: "Menu" }).focus();
    await page.keyboard.press("Enter");
    await expect(menu.getByRole("menuitem", { name: "Cut" })).toBeFocused();
    await page.keyboard.press(key);
    await expect(menu).toBeHidden();
    await expect(page.getByRole("button", { name })).toBeFocused();
  }
});

// #1025: Enter or Space on an `asChild` button item clicks it, as in Radix,
// so the button's `onClick` and the item's `onSelect` each run once.
for (const focusModel of ["roving", "virtual"] as const) {
  for (const press of ["Enter", "Space", "click"] as const) {
    test(`${press} on an asChild button item in a ${focusModel} menu runs onClick and onSelect once`, async ({
      mount,
      page,
    }) => {
      const problems = collectProblems(page);
      await mount(<AsChildButtonMenu focusModel={focusModel} />);
      const trigger = page.getByRole("button", { name: "Actions" });
      const menu = page.getByRole("menu");
      await trigger.focus();
      await page.keyboard.press("ArrowDown");
      const item = menu.getByRole("menuitem", { name: "Save" });
      await expect(item).toHaveAttribute("data-highlighted", "");
      if (press === "click") {
        await item.click();
      } else {
        await page.keyboard.press(press);
      }
      await expect(menu).toBeHidden();
      await expect(trigger).toBeFocused();
      await expect(page.getByRole("status")).toHaveText("clicks=1 selects=1");
      expect(problems).toStrictEqual([]);
    });
  }
}

// #1046: Enter or Space on an `asChild` checkbox or radio item clicks it, as a
// pointer does, so the button's `onClick` and the value change each run once,
// and the menu closes as after a click.
const CHECKABLE_PICKS = [
  {
    item: "Grid",
    keys: [],
    log: "click,checked:true",
    role: "menuitemcheckbox",
  },
  {
    item: "Beta",
    keys: ["End"],
    log: "click:Beta,radio:b",
    role: "menuitemradio",
  },
  {
    item: "Alpha",
    keys: ["ArrowDown"],
    log: "click:Alpha,radio:a",
    role: "menuitemradio",
  },
] as const;

for (const { item, keys, log, role } of CHECKABLE_PICKS) {
  for (const press of ["Enter", "Space", "click"] as const) {
    test(`${press} on the asChild ${role} ${item} runs onClick and the change once`, async ({
      mount,
      page,
    }) => {
      const problems = collectProblems(page);
      await mount(<AsChildCheckableMenu />);
      const trigger = page.getByRole("button", { name: "View" });
      const menu = page.getByRole("menu");
      await trigger.focus();
      await page.keyboard.press("ArrowDown");
      for (const key of keys) {
        await page.keyboard.press(key);
      }
      const target = menu.getByRole(role, { name: item });
      await expect(target).toHaveAttribute("data-highlighted", "");
      if (press === "click") {
        await target.click();
      } else {
        await page.keyboard.press(press);
      }
      await expect(menu).toBeHidden();
      await expect(trigger).toBeFocused();
      await expect(page.getByRole("status")).toHaveText(log);
      expect(problems).toStrictEqual([]);
    });
  }
}

// #1059: with `closeOnSelect={false}`, Enter or Space on the radio item that
// already holds the value clicks it once, as a pointer does. The value stays,
// and the menu stays open. A new value still runs the click and the change.
const KEEP_OPEN_RADIO_PICKS = [
  { checked: "Alpha", item: "Alpha", keys: [], log: "click:Alpha" },
  {
    checked: "Beta",
    item: "Beta",
    keys: ["ArrowDown"],
    log: "click:Beta,radio:b",
  },
] as const;

for (const { checked, item, keys, log } of KEEP_OPEN_RADIO_PICKS) {
  for (const press of ["Enter", "Space", "click"] as const) {
    test(`${press} on the asChild radio ${item} with closeOnSelect false runs onClick once and stays open`, async ({
      mount,
      page,
    }) => {
      const problems = collectProblems(page);
      await mount(<AsChildCheckableMenu closeOnSelect={false} />);
      const trigger = page.getByRole("button", { name: "View" });
      const menu = page.getByRole("menu");
      await trigger.focus();
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowDown");
      for (const key of keys) {
        await page.keyboard.press(key);
      }
      const target = menu.getByRole("menuitemradio", { name: item });
      await expect(target).toHaveAttribute("data-highlighted", "");
      if (press === "click") {
        await target.click();
      } else {
        await page.keyboard.press(press);
      }
      await expect(page.getByRole("status")).toHaveText(log);
      await expect(menu).toBeVisible();
      await expect(
        menu.getByRole("menuitemradio", { name: checked }),
      ).toHaveAttribute("aria-checked", "true");
      expect(problems).toStrictEqual([]);
    });
  }
}

// #1059 review: a radio item that keeps the menu open, inside a submenu, also
// keeps the submenu open, and its submenu reports no close. Pointer and keys
// behave as before #1059. Enter and Space on the chosen item there still don't
// click it (a known gap), so their log is empty.
const SUBMENU_KEEP_OPEN_PICKS = [
  {
    item: "Alpha",
    keys: [],
    logs: { click: "click:Alpha", Enter: "", Space: "" },
  },
  {
    item: "Beta",
    keys: ["ArrowDown"],
    logs: {
      click: "click:Beta,radio:b",
      Enter: "click:Beta,radio:b",
      Space: "click:Beta,radio:b",
    },
  },
] as const;

for (const { item, keys, logs } of SUBMENU_KEEP_OPEN_PICKS) {
  for (const press of ["Enter", "Space", "click"] as const) {
    test(`${press} on the asChild radio ${item} with closeOnSelect false in a submenu keeps the submenu open`, async ({
      mount,
      page,
    }) => {
      const problems = collectProblems(page);
      await mount(<SubmenuKeepOpenRadioMenu />);
      await page.getByRole("button", { name: "View" }).focus();
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowRight");
      const submenu = page.getByRole("menu").nth(1);
      await expect(submenu).toBeVisible();
      for (const key of keys) {
        await page.keyboard.press(key);
      }
      const target = submenu.getByRole("menuitemradio", { name: item });
      await expect(target).toHaveAttribute("data-highlighted", "");
      if (press === "click") {
        await target.click();
      } else {
        await page.keyboard.press(press);
      }
      const log = ["sub:true", logs[press]].filter(Boolean).join(",");
      await expect(page.getByRole("status")).toHaveText(log);
      await expect(submenu).toBeVisible();
      await expect(
        submenu.getByRole("menuitemradio", { name: item }),
      ).toHaveAttribute("aria-checked", "true");
      expect(problems).toStrictEqual([]);
    });
  }
}
