import { expect, test } from "@playwright/experimental-ct-react";

import { SidebarProvider } from "../../atoms/sidebar-provider/sidebar-provider";
import { Sidebar } from "./sidebar";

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
    await expect(page).toHaveScreenshot("sidebar-default.png");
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
