import { expect } from "@playwright/experimental-ct-react";
import { expectRendered, test } from "../../../../playwright/ct";
import type { Page } from "playwright/test";

import { SidebarProvider } from "../../atoms/sidebar-provider/sidebar-provider";
import { Sidebar } from "./sidebar";
import { SidebarHydrated, SidebarServerHtml } from "./sidebar.visual.fixture";

const sampleSections = [
  {
    items: [
      { href: "/introduction", title: "Introduction" },
      { href: "/getting-started", title: "Getting Started" },
    ],
    title: "Overview",
  },
  {
    collapsible: true,
    defaultOpen: true,
    items: [
      { href: "/button", title: "Button" },
      { href: "/input", title: "Input" },
      { href: "/dialog", title: "Dialog" },
    ],
    title: "Components",
  },
];

test.describe("Sidebar Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <SidebarProvider>
        <div style={{ display: "flex", height: 400, width: 300 }}>
          <Sidebar sections={sampleSections} />
        </div>
      </SidebarProvider>,
    );
    await expectRendered(page);
  });

  test("a link in a collapsible section shows its whole focus ring", async ({
    mount,
    page,
  }) => {
    await mount(
      <SidebarProvider>
        <div style={{ display: "flex", height: 400, width: 300 }}>
          <Sidebar sections={sampleSections} />
        </div>
      </SidebarProvider>,
    );
    const link = page.getByRole("link", { name: "Button" });
    await expect(link).toBeVisible();
    await expect
      .poll(async () => {
        await page.keyboard.press("Tab");
        return link.evaluate((element) => element === document.activeElement);
      })
      .toBe(true);

    const clipped = await link.evaluate((element) => {
      const spreads = [
        ...getComputedStyle(element).boxShadow.matchAll(
          /(\d+(?:\.\d+)?)px(?=\s*(?:,|$))/g,
        ),
      ].map((match) => Number(match[1]));
      const ring = Math.max(0, ...spreads);
      const box = element.getBoundingClientRect();
      const edges = {
        bottom: box.bottom + ring,
        left: box.left - ring,
        right: box.right + ring,
        top: box.top - ring,
      };
      const clippers: string[] = [];
      let parent = element.parentElement;
      while (parent) {
        const style = getComputedStyle(parent);
        if (style.overflowX !== "visible" || style.overflowY !== "visible") {
          const clip = parent.getBoundingClientRect();
          if (
            edges.top < clip.top ||
            edges.bottom > clip.bottom ||
            edges.left < clip.left ||
            edges.right > clip.right
          ) {
            clippers.push(parent.className);
          }
        }
        parent = parent.parentElement;
      }
      return { clippers, ring };
    });
    expect(clipped.ring).toBeGreaterThan(0);
    expect(clipped.clippers).toEqual([]);
  });
});

const foldSections = [
  {
    collapsible: true,
    defaultOpen: false,
    items: [{ href: "/forms", title: "Forms" }],
    title: "Guides",
  },
  {
    collapsible: true,
    items: [{ href: "/button", title: "Button" }],
    title: "Components",
  },
];

test.describe("Sidebar folded sections", () => {
  test.beforeEach(async ({ mount }) => {
    await mount(
      <SidebarProvider>
        <div style={{ display: "flex", height: 400, width: 300 }}>
          <Sidebar sections={foldSections} />
        </div>
      </SidebarProvider>,
    );
  });

  test("Tab and the accessibility tree skip a folded section's links", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(String(error)));

    const guides = page.getByRole("button", { name: "Guides" });
    const components = page.getByRole("button", { name: "Components" });
    const forms = page.getByRole("link", { name: "Forms" });

    const client = await page.context().newCDPSession(page);
    await client.send("Accessibility.enable");
    const inAccessibilityTree = async (name: string): Promise<boolean> => {
      const { nodes } = await client.send("Accessibility.getFullAXTree");
      return nodes.some((node) => !node.ignored && node.name?.value === name);
    };

    // An open section's link proves the tree is built before checking absence.
    await expect.poll(() => inAccessibilityTree("Button")).toBe(true);
    await expect.poll(() => inAccessibilityTree("Forms")).toBe(false);
    await guides.focus();
    await page.keyboard.press("Tab");
    await expect(components).toBeFocused();

    await guides.click();
    await expect(forms).toBeVisible();
    await expect.poll(() => inAccessibilityTree("Forms")).toBe(true);
    await guides.focus();
    await page.keyboard.press("Tab");
    await expect(forms).toBeFocused();

    await guides.click();
    await expect.poll(() => inAccessibilityTree("Forms")).toBe(false);
    await guides.focus();
    await page.keyboard.press("Tab");
    await expect(components).toBeFocused();

    expect(errors).toEqual([]);
  });

  test("the toggle exposes aria-expanded and aria-controls", async ({
    page,
  }) => {
    const guides = page.getByRole("button", { name: "Guides" });
    const components = page.getByRole("button", { name: "Components" });

    await expect(guides).toHaveAttribute("aria-expanded", "false");
    await expect(components).toHaveAttribute("aria-expanded", "true");
    const panelId = await guides.getAttribute("aria-controls");
    expect(panelId).toBeTruthy();
    await expect(page.locator(`[id="${panelId}"]`)).toContainText("Forms");

    await guides.click();
    await expect(guides).toHaveAttribute("aria-expanded", "true");
    await guides.click();
    await expect(guides).toHaveAttribute("aria-expanded", "false");
  });
});

/** Presses Tab from the page start and names each control it lands on. */
async function tabOrder(page: Page, stops: number): Promise<string[]> {
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  });
  const names: string[] = [];
  for (let stop = 0; stop < stops; stop += 1) {
    await page.keyboard.press("Tab");
    names.push(
      await page.evaluate(() => {
        const active = document.activeElement;
        return (
          active?.getAttribute("aria-label") ??
          active?.textContent?.trim() ??
          ""
        );
      }),
    );
  }
  return names;
}

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(String(error)));
  return errors;
}

const DESKTOP_ORDER = [
  "Menu",
  "Introduction",
  "Getting Started",
  "Guides",
  "After",
];

test.describe("Sidebar Tab order", () => {
  test("at phone width the server HTML keeps the drawer out of the Tab order", async ({
    mount,
    page,
  }) => {
    await page.setViewportSize({ height: 667, width: 375 });
    await mount(<SidebarServerHtml />);
    await expect(page.getByRole("link", { name: "After" })).toBeVisible();

    expect(await tabOrder(page, 2)).toEqual(["Menu", "After"]);
  });

  test("at phone width the drawer joins the Tab order only while open", async ({
    mount,
    page,
  }) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ height: 667, width: 375 });
    await mount(<SidebarHydrated />);
    const menu = page.getByRole("button", { name: "Menu" });
    await expect(page.locator("aside")).toHaveAttribute("inert");

    expect(await tabOrder(page, 2)).toEqual(["Menu", "After"]);

    await menu.click();
    await expect(page.getByRole("navigation")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("link", { name: "Introduction" }),
    ).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(menu).toBeFocused();
    await expect(page.locator("aside")).toHaveAttribute("inert");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "After" })).toBeFocused();

    expect(errors).toEqual([]);
  });

  test("at desktop width the Tab order is the same before and after hydration", async ({
    mount,
    page,
  }) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ height: 720, width: 1280 });
    const server = await mount(<SidebarServerHtml />);
    await expect(page.getByRole("link", { name: "After" })).toBeVisible();
    expect(await tabOrder(page, DESKTOP_ORDER.length)).toEqual(DESKTOP_ORDER);
    await server.unmount();

    await mount(<SidebarHydrated />);
    await expect(page.locator("aside")).not.toHaveAttribute("inert");
    expect(await tabOrder(page, DESKTOP_ORDER.length)).toEqual(DESKTOP_ORDER);

    expect(errors).toEqual([]);
  });
});
