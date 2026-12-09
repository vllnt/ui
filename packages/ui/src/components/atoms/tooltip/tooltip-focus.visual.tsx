import { expect } from "@playwright/experimental-ct-react";
import { test } from "../../../../playwright/ct";
import type { Locator, Page } from "playwright/test";

import { Combobox } from "../../organisms/combobox/combobox";
import { Button } from "../button/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../dropdown-menu/dropdown-menu";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "../hover-card/hover-card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../select/select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./tooltip";
import {
  DialogWithCloseHandler,
  MobileSidebar,
  OpenedCompletionDialog,
  ReturnFocusDialog,
} from "./tooltip-focus.visual.fixture";

/**
 * Wraps a control in a tooltip. The control renders its own trigger, so the
 * tooltip's trigger is a span around it, and focus on the control bubbles to it.
 *
 * @param control - The control the tooltip describes.
 * @returns The tooltip around the control, then a button to tab to.
 */
function withTooltip(control: React.ReactNode): React.ReactElement {
  return (
    <TooltipProvider delayDuration={0}>
      <div className="flex w-80 flex-col items-start gap-4 p-6">
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="inline-block w-64">{control}</span>
          </TooltipTrigger>
          <TooltipContent>About this control</TooltipContent>
        </Tooltip>
        <Button variant="outline">Next</Button>
      </div>
    </TooltipProvider>
  );
}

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
 * Checks that the tooltip stays closed. The tooltip opens in the same task as
 * the focus that opens it, so two frames are long enough for it to show.
 *
 * @param page - The page under test.
 */
async function expectNoTooltip(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }),
  );
  await expect(page.getByRole("tooltip")).toHaveCount(0);
}

/**
 * Tabs onto `trigger` and checks that its tooltip opens, then presses Escape
 * to close the tooltip.
 *
 * @param page - The page under test.
 * @param trigger - The control inside the tooltip.
 */
async function tabOntoTrigger(page: Page, trigger: Locator): Promise<void> {
  await page.keyboard.press("Tab");
  await expect(trigger).toBeFocused();
  await expect(page.getByRole("tooltip")).toHaveText("About this control");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("tooltip")).toHaveCount(0);
}

const FRAMEWORKS = [
  { label: "Next.js", value: "next.js" },
  { label: "React", value: "react" },
  { label: "SvelteKit", value: "sveltekit" },
];

test.describe("Tooltip on a trigger that gets focus back", () => {
  test("opens when the keyboard moves focus onto its trigger", async ({
    mount,
    page,
  }) => {
    const problems = collectProblems(page);
    await mount(withTooltip(<Button variant="outline">Info</Button>));
    const trigger = page.getByRole("button", { name: "Info" });

    await page.keyboard.press("Tab");
    await expect(trigger).toBeFocused();
    await expect(page.getByRole("tooltip")).toHaveText("About this control");
    expect(problems).toEqual([]);
  });

  test("stays closed when a Combobox pick with Enter returns focus", async ({
    mount,
    page,
  }) => {
    const problems = collectProblems(page);
    await mount(
      withTooltip(<Combobox aria-label="Framework" options={FRAMEWORKS} />),
    );
    const trigger = page.getByRole("combobox", { name: /Framework/ });

    await tabOntoTrigger(page, trigger);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("combobox", { name: "Search options" })).toBeFocused();
    await page.keyboard.type("svel");
    await page.keyboard.press("Enter");

    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toHaveAccessibleName(/SvelteKit/);
    await expectNoTooltip(page);

    // Focus the keyboard brings back later still opens it.
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Next" })).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(trigger).toBeFocused();
    await expect(page.getByRole("tooltip")).toHaveText("About this control");
    expect(problems).toEqual([]);
  });

  test("stays closed when a Select pick with Enter returns focus", async ({
    mount,
    page,
  }) => {
    const problems = collectProblems(page);
    await mount(
      withTooltip(
        <Select>
          <SelectTrigger aria-label="Fruit">
            <SelectValue placeholder="Pick a fruit" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="apple">Apple</SelectItem>
            <SelectItem value="cherry">Cherry</SelectItem>
          </SelectContent>
        </Select>,
      ),
    );
    const trigger = page.locator('button[aria-label="Fruit"]');

    await tabOntoTrigger(page, trigger);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("option", { name: "Apple" })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");

    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveText(/Cherry/);
    await expectNoTooltip(page);
    expect(problems).toEqual([]);
  });

  test("stays closed when a DropdownMenu pick with Enter returns focus", async ({
    mount,
    page,
  }) => {
    const problems = collectProblems(page);
    await mount(
      withTooltip(
        <DropdownMenu>
          <DropdownMenuTrigger className="rounded-md border px-4 py-2 text-sm">
            Actions
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Copy</DropdownMenuItem>
            <DropdownMenuItem>Paste</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      ),
    );
    const trigger = page.getByRole("button", { name: "Actions" });

    await tabOntoTrigger(page, trigger);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menu")).toBeVisible();
    await page.keyboard.press("Enter");

    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await expectNoTooltip(page);
    expect(problems).toEqual([]);
  });

  test("keeps a HoverCard closed past its delay after a Combobox pick with Enter", async ({
    mount,
    page,
  }) => {
    const problems = collectProblems(page);
    await mount(
      <div className="flex w-80 flex-col items-start gap-4 p-6">
        <HoverCard openDelay={100}>
          <HoverCardTrigger asChild>
            <span className="inline-block w-64">
              <Combobox aria-label="Framework" options={FRAMEWORKS} />
            </span>
          </HoverCardTrigger>
          <HoverCardContent>About this card</HoverCardContent>
        </HoverCard>
        <Button variant="outline">Next</Button>
      </div>,
    );
    const trigger = page.getByRole("combobox", { name: /Framework/ });
    const card = page.getByText("About this card");

    await page.keyboard.press("Tab");
    await expect(trigger).toBeFocused();
    await expect(card).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("combobox", { name: "Search options" })).toBeFocused();
    await expect(card).toBeHidden();
    await page.keyboard.type("svel");
    await page.keyboard.press("Enter");

    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveAccessibleName(/SvelteKit/);
    // Past the card's 100 ms open delay.
    await page.waitForTimeout(400);
    await expect(card).toBeHidden();

    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    await expect(trigger).toBeFocused();
    await expect(card).toBeVisible();
    expect(problems).toEqual([]);
  });
});

test.describe("Tooltip on an opener that a closing modal gives focus back", () => {
  test("stays closed when Escape closes a dialog that useReturnFocus returns from", async ({
    mount,
    page,
  }) => {
    const problems = collectProblems(page);
    await mount(<ReturnFocusDialog />);
    const opener = page.getByRole("button", { name: "Open" });

    await tabOntoTrigger(page, opener);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog", { name: "Details" })).toBeVisible();
    await page.keyboard.press("Escape");

    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(opener).toBeFocused();
    await expectNoTooltip(page);

    // Focus the keyboard brings back later still opens it.
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Next" })).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(opener).toBeFocused();
    await expect(page.getByRole("tooltip")).toHaveText("About this control");
    expect(problems).toEqual([]);
  });

  for (const modal of [true, false]) {
    test(`stays closed when Escape closes a ${modal ? "modal" : "non-modal"} CompletionDialog`, async ({
      mount,
      page,
    }) => {
      const problems = collectProblems(page);
      await mount(<OpenedCompletionDialog modal={modal} />);
      const opener = page.getByRole("button", { name: "Open" });

      await tabOntoTrigger(page, opener);
      await page.keyboard.press("Enter");
      await expect(page.getByRole("dialog", { name: "Done?" })).toBeVisible();
      await page.keyboard.press("Escape");

      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(opener).toBeFocused();
      await expectNoTooltip(page);
      expect(problems).toEqual([]);
    });
  }

  test("stays closed when Escape closes the mobile Sidebar", async ({
    mount,
    page,
  }) => {
    const problems = collectProblems(page);
    await page.setViewportSize({ height: 700, width: 800 });
    await mount(<MobileSidebar />);
    const toggle = page.getByRole("button", { name: "Open menu" });

    await tabOntoTrigger(page, toggle);
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("button", { name: "Close menu" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");

    // The toggle reads "Open menu" again once the sidebar has closed.
    await expect(toggle).toBeFocused();
    await expectNoTooltip(page);
    expect(problems).toEqual([]);
  });

  test("stays closed when Escape closes a Dialog whose onCloseAutoFocus keeps the default", async ({
    mount,
    page,
  }) => {
    const problems = collectProblems(page);
    await mount(<DialogWithCloseHandler />);
    const opener = page.getByRole("button", { name: "Open" });

    await tabOntoTrigger(page, opener);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog", { name: "Details" })).toBeVisible();
    await page.keyboard.press("Escape");

    await expect(page.getByRole("status")).toHaveText("Closed 1 times");
    await expect(opener).toBeFocused();
    await expectNoTooltip(page);
    expect(problems).toEqual([]);
  });
});

/**
 * Scrolls the page with the wheel while a popup is open, so the control that
 * opened it is out of view.
 *
 * @param page - The page under test.
 * @param x - Where the pointer sits, away from the popup's panel.
 */
async function scrollAway(page: Page, x: number): Promise<void> {
  await page.mouse.move(x, 300);
  await page.mouse.wheel(0, 2500);
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(0);
}

test.describe("An opener scrolled out of view while a non-modal popup is open", () => {
  test("comes back into view when Escape closes a non-modal CompletionDialog", async ({
    mount,
    page,
  }) => {
    const problems = collectProblems(page);
    await page.setViewportSize({ height: 600, width: 1000 });
    await mount(<OpenedCompletionDialog modal={false} tall />);
    const opener = page.getByRole("button", { name: "Open" });

    await tabOntoTrigger(page, opener);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog", { name: "Done?" })).toBeVisible();
    await scrollAway(page, 5);
    await page.keyboard.press("Escape");

    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(opener).toBeFocused();
    await expect(opener).toBeInViewport();
    await expectNoTooltip(page);
    expect(problems).toEqual([]);
  });

  test("comes back into view when Escape closes the mobile Sidebar", async ({
    mount,
    page,
  }) => {
    const problems = collectProblems(page);
    await page.setViewportSize({ height: 700, width: 800 });
    await mount(<MobileSidebar tall />);
    const toggle = page.getByRole("button", { name: "Open menu" });

    await tabOntoTrigger(page, toggle);
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("button", { name: "Close menu" }),
    ).toBeVisible();
    await scrollAway(page, 780);
    await page.keyboard.press("Escape");

    await expect(toggle).toBeFocused();
    await expect(toggle).toBeInViewport();
    await expectNoTooltip(page);
    expect(problems).toEqual([]);
  });
});

test.describe("An opener scrolled out of view under an open modal", () => {
  test("comes back into view when Escape closes a modal CompletionDialog", async ({
    mount,
    page,
  }) => {
    const problems = collectProblems(page);
    await page.setViewportSize({ height: 600, width: 1000 });
    await mount(<OpenedCompletionDialog modal tall />);
    const opener = page.getByRole("button", { name: "Open" });

    await tabOntoTrigger(page, opener);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog", { name: "Done?" })).toBeVisible();
    // The modal's scroll lock blocks the wheel, so scroll the page by script.
    await page.evaluate(() => {
      window.scrollTo(0, 2500);
    });
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(0);
    await expect(opener).not.toBeInViewport();
    await page.keyboard.press("Escape");

    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(opener).toBeFocused();
    await expect(opener).toBeInViewport();
    await expectNoTooltip(page);
    expect(problems).toEqual([]);
  });
});
