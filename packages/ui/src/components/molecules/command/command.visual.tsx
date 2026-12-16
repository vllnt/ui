import { expect } from "@playwright/experimental-ct-react";
import { expectRendered, test } from "../../../../playwright/ct";
import type { Page } from "playwright/test";

import {
  Command,
  CommandDialog,
  CommandInput,
  CommandItem,
  CommandList,
} from "./command";

test.describe("Command Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<Command>Test</Command>);
    await expectRendered(page);
  });
});

const ITEMS = Array.from({ length: 40 }, (_, index) => `Item ${index + 1}`);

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
 * Reads the dialog's box once its enter animation has settled.
 *
 * @param page - The page that holds the open dialog.
 * @returns The dialog's bounding box.
 */
async function settledDialogBox(page: Page) {
  const dialog = page.getByRole("dialog", { name: "Command Menu" });
  await expect(dialog).toBeVisible();
  await expect
    .poll(() => dialog.evaluate((element) => element.getAnimations().length))
    .toBe(0);
  const box = await dialog.boundingBox();
  if (!box) {
    throw new Error("The dialog has no box");
  }

  return box;
}

// Real-browser check of CommandDialog `fullScreenBelow` and `top`: the geometry
// at phone and desktop widths, the list scrolling inside the full screen, and
// the dialog staying modal. No screenshots, so no baselines.
test.describe("CommandDialog fullScreenBelow={768} at 390 px", () => {
  test.use({ viewport: { height: 844, width: 390 } });

  test("fills the viewport, scrolls the list inside, stays modal", async ({
    mount,
    page,
  }) => {
    const problems = collectProblems(page);
    await mount(
      <CommandDialog defaultOpen fullScreenBelow={768}>
        <CommandInput placeholder="Search" />
        <CommandList>
          {ITEMS.map((item) => (
            <CommandItem key={item}>{item}</CommandItem>
          ))}
        </CommandList>
      </CommandDialog>,
    );

    const box = await settledDialogBox(page);
    expect(box).toEqual({ height: 844, width: 390, x: 0, y: 0 });

    const list = page.getByRole("listbox");
    const listBox = await list.boundingBox();
    expect((listBox?.y ?? 0) + (listBox?.height ?? 0)).toBeLessThanOrEqual(844);
    const scroll = await list.evaluate((element) => ({
      client: element.clientHeight,
      height: element.scrollHeight,
    }));
    expect(scroll.height).toBeGreaterThan(scroll.client);
    expect(scroll.client).toBeGreaterThan(300);

    const close = page.getByRole("button", { name: "Close" });
    const closeBox = await close.boundingBox();
    expect(closeBox?.width).toBeGreaterThanOrEqual(44);
    expect(closeBox?.height).toBeGreaterThanOrEqual(44);
    expect((closeBox?.x ?? 0) + (closeBox?.width ?? 0)).toBeLessThanOrEqual(
      390,
    );
    expect(closeBox?.y).toBeGreaterThanOrEqual(0);
    expect(closeBox?.y).toBeLessThan(8);
    const searchBox = await page.getByPlaceholder("Search").boundingBox();
    expect((searchBox?.x ?? 0) + (searchBox?.width ?? 0)).toBeLessThanOrEqual(
      closeBox?.x ?? 0,
    );

    await expect(page.getByPlaceholder("Search")).toBeFocused();
    expect(
      await page.evaluate(
        () =>
          getComputedStyle(document.documentElement).overflow === "hidden" ||
          getComputedStyle(document.body).overflow === "hidden",
      ),
    ).toBe(true);
    for (let step = 0; step < 4; step += 1) {
      await page.keyboard.press("Tab");
      expect(
        await page.evaluate(
          () => document.activeElement?.closest("[role=dialog]") !== null,
        ),
      ).toBe(true);
    }

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    expect(problems).toEqual([]);
  });

  test("keeps the list's end above the on-screen keyboard", async ({
    mount,
    page,
  }) => {
    await mount(
      <CommandDialog defaultOpen fullScreenBelow={768}>
        <CommandInput placeholder="Search" />
        <CommandList>
          {ITEMS.map((item) => (
            <CommandItem key={item}>{item}</CommandItem>
          ))}
        </CommandList>
      </CommandDialog>,
    );
    await settledDialogBox(page);

    // ui-sdk writes --keyboard-inset on the dialog from the visual viewport;
    // desktop Chromium has no on-screen keyboard, so the test writes it.
    await page
      .getByRole("dialog")
      .evaluate((element) =>
        element.style.setProperty("--keyboard-inset", "300px"),
      );
    const box = await settledDialogBox(page);
    expect(box).toEqual({ height: 544, width: 390, x: 0, y: 0 });
    const listBox = await page.getByRole("listbox").boundingBox();
    expect((listBox?.y ?? 0) + (listBox?.height ?? 0)).toBeLessThanOrEqual(544);
    const scroll = await page.getByRole("listbox").evaluate((element) => ({
      client: element.clientHeight,
      height: element.scrollHeight,
    }));
    expect(scroll.height).toBeGreaterThan(scroll.client);
  });

  test("the default centered card does not fill the height", async ({
    mount,
    page,
  }) => {
    const problems = collectProblems(page);
    await mount(
      <CommandDialog defaultOpen>
        <CommandInput placeholder="Search" />
        <CommandList>
          {ITEMS.map((item) => (
            <CommandItem key={item}>{item}</CommandItem>
          ))}
        </CommandList>
      </CommandDialog>,
    );

    const box = await settledDialogBox(page);
    expect(box.height).toBeLessThan(500);
    expect(box.y).toBeGreaterThan(100);
    expect(problems).toEqual([]);
  });
});

test.describe("CommandDialog at 1280 px", () => {
  test.use({ viewport: { height: 800, width: 1280 } });

  test("fullScreenBelow={768} stays a centred 512 px card above the breakpoint", async ({
    mount,
    page,
  }) => {
    const problems = collectProblems(page);
    await mount(
      <CommandDialog defaultOpen fullScreenBelow={768}>
        <CommandInput placeholder="Search" />
        <CommandList>
          {ITEMS.map((item) => (
            <CommandItem key={item}>{item}</CommandItem>
          ))}
        </CommandList>
      </CommandDialog>,
    );

    const box = await settledDialogBox(page);
    expect(box.width).toBe(512);
    expect(box.x).toBe(384);
    expect(Math.round(box.y + box.height / 2)).toBe(400);
    expect(problems).toEqual([]);
  });

  test("fullScreenBelow={1024} keeps the card at 1280 px", async ({
    mount,
    page,
  }) => {
    await mount(
      <CommandDialog defaultOpen fullScreenBelow={1024}>
        <CommandInput placeholder="Search" />
      </CommandDialog>,
    );

    const box = await settledDialogBox(page);
    expect(box.width).toBe(512);
  });

  test("upper-third pins the top edge at 20% while results filter", async ({
    mount,
    page,
  }) => {
    const problems = collectProblems(page);
    await mount(
      <CommandDialog defaultOpen top="upper-third">
        <CommandInput placeholder="Search" />
        <CommandList>
          {ITEMS.map((item) => (
            <CommandItem key={item}>{item}</CommandItem>
          ))}
        </CommandList>
      </CommandDialog>,
    );

    const before = await settledDialogBox(page);
    expect(before.y).toBe(160);
    expect(before.x).toBe(384);

    await page.getByPlaceholder("Search").fill("Item 40");
    await expect(page.getByRole("option")).toHaveCount(1);
    const after = await settledDialogBox(page);
    expect(after.y).toBe(160);
    expect(after.height).toBeLessThan(before.height);
    expect(problems).toEqual([]);
  });
});

test.describe("CommandDialog fullScreenBelow={1024} at 834 px", () => {
  test.use({ viewport: { height: 1112, width: 834 } });

  test("fills a tablet-width viewport", async ({ mount, page }) => {
    await mount(
      <CommandDialog defaultOpen fullScreenBelow={1024}>
        <CommandInput placeholder="Search" />
      </CommandDialog>,
    );

    const box = await settledDialogBox(page);
    expect(box).toEqual({ height: 1112, width: 834, x: 0, y: 0 });
    const radius = await page
      .getByRole("dialog")
      .evaluate((element) => getComputedStyle(element).borderTopLeftRadius);
    expect(radius).toBe("0px");
  });
});

test.describe("CommandList names in Chromium", () => {
  test("label names the list over the search field; without it the field names the list", async ({
    mount,
    page,
  }) => {
    const client = await page.context().newCDPSession(page);
    await client.send("Accessibility.enable");
    const listNames = async (): Promise<string[]> => {
      const { nodes } = await client.send("Accessibility.getFullAXTree");
      return nodes
        .filter((node) => !node.ignored && node.role?.value === "listbox")
        .map((node) => String(node.name?.value ?? ""));
    };

    const labelled = await mount(
      <Command>
        <CommandInput aria-label="Search" />
        <CommandList label="Results">
          <CommandItem>One</CommandItem>
        </CommandList>
      </Command>,
    );
    await expect.poll(listNames).toEqual(["Results"]);
    await labelled.unmount();

    await mount(
      <Command>
        <CommandInput aria-label="Search" />
        <CommandList>
          <CommandItem>One</CommandItem>
        </CommandList>
      </Command>,
    );
    await expect.poll(listNames).toEqual(["Search"]);
  });
});
