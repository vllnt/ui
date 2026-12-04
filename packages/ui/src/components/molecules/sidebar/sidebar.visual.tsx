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
