import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { buildConsumer, mountConsumer } from "./registry-consumer";

async function renderInstalled(
  page: Page,
  testInfo: TestInfo,
  item: string,
  component: string,
  markup: string,
  imports = "",
) {
  const consumer = await buildConsumer(
    item,
    `
import { createRoot } from "react-dom/client";
import "@vllnt/ui/styles.css";
import { ${component} } from "./components/ui/${item}";
${imports}

createRoot(document.getElementById("root")!).render(${markup});
`,
    testInfo,
    { checkTypes: true },
  );
  await mountConsumer(page, consumer);
}

test.describe.configure({ mode: "default" });

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test("registry Skip Link jumps to the consumer's main landmark", async ({
  page,
}, testInfo) => {
  await renderInstalled(
    page,
    testInfo,
    "skip-link",
    "SkipLink",
    `<>
      <SkipLink>Skip to content</SkipLink>
      <nav aria-label="Primary"><a href="#main">Read more</a></nav>
      <main id="main" tabIndex={-1}>Article</main>
    </>`,
  );

  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toHaveAttribute("href", "#main");
  await page.keyboard.press("Tab");
  await expect(skip).toBeFocused();
  await expect(skip).toHaveCSS("position", "fixed");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
});

test("registry Site Footer renders and follows the consumer's links", async ({
  page,
}, testInfo) => {
  await renderInstalled(
    page,
    testInfo,
    "site-footer",
    "SiteFooter",
    `<>
      <main id="contact">Contact</main>
      <SiteFooter brand="Field Notes" tagline="A field guide" navLabel="Footer"
        otherSite="Other site" columns={[{
          id: "resources",
          heading: "Resources",
          links: [{
            href: "#contact",
            label: "Contact",
            health: { label: "Available", tone: "success" },
          }],
        }]} />
    </>`,
  );

  const footer = page.getByRole("contentinfo");
  const contact = footer.getByRole("link", { name: "Contact" });
  await expect(contact).toHaveAccessibleDescription("Available");
  await contact.click();
  await expect(page).toHaveURL(/#contact$/);
});

test("registry Theme Bar changes the consumer's theme", async ({
  page,
}, testInfo) => {
  await renderInstalled(
    page,
    testInfo,
    "theme-bar",
    "ThemeBar",
    `<ThemeProvider attribute="class" defaultTheme="light">
      <ThemeBar label="Theme" options={{ light: "Light", dark: "Dark", system: "System" }} />
    </ThemeProvider>`,
    'import { ThemeProvider } from "next-themes";',
  );

  const dark = page.getByRole("radio", { name: "Dark" });
  await dark.click();
  await expect(dark).toBeChecked();
  await expect(page.locator("html")).toHaveClass("dark");
});

for (const [item, component] of [
  ["site-header", "SiteHeader"],
  ["site-header-static", "SiteHeaderStatic"],
] as const) {
  test(`registry ${component} opens both navigation menus`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 1024, height: 800 });
    const closeLabel =
      component === "SiteHeader" ? ', close: "Close menu"' : "";
    await renderInstalled(
      page,
      testInfo,
      item,
      component,
      `<>
        <${component} brand="Field Notes" homeHref="/"
          labels={{ home: "Field Notes home", primary: "Primary", menu: "Menu", open: "Open menu"${closeLabel} }}
          items={[{ href: "#guide", label: "Guide", bar: "tablet" }]}
          network={{ label: "Switch sites", groups: [{
            id: "sites",
            items: [{ current: false, href: "#archive", label: "Archive" }],
          }] }} />
        <main><h1 id="guide">Guide</h1><h2 id="archive">Archive</h2></main>
      </>`,
    );

    const header = page.getByRole("banner");
    await expect(
      header
        .getByRole("navigation", { name: "Primary" })
        .getByRole("link", { name: "Guide" }),
    ).toBeVisible();
    await page.setViewportSize({ width: 390, height: 800 });
    await header.getByRole("button", { name: /Switch sites/ }).click();
    const archive = header.getByRole("link", { name: "Archive" });
    await expect(archive).toBeVisible();
    await expect(archive).toHaveAttribute("data-shell-slot", "switcher");

    await page.keyboard.press("Escape");
    await expect(archive).toBeHidden();
    await header.getByRole("button", { name: "Open menu" }).click();
    const guide = header
      .getByRole("navigation", { name: "Menu" })
      .getByRole("link", { name: "Guide" });
    await expect(guide).toHaveAttribute("data-shell-slot", "menu");
    await guide.click();
    await expect(page).toHaveURL(/#guide$/);
  });
}
