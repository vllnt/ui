import { expect, type Locator, type Page, test } from "@playwright/test";

/**
 * The runtime half of the backdrop-filter budget in DESIGN.md ("Glass
 * material", Backdrop-filter budget): at most 5 blurred layers on screen at
 * once, the scrim counts, a `ProgressiveBlur` counts as its `layers`.
 * `packages/ui/src/lib/glass-budget.test.ts` checks the source (blur radius,
 * tokens, a solid switch); only a page in a browser can count the layers.
 */
const MAX_BLURRED_LAYERS = 5;

/** How long React may take to hydrate a control after the page loads. */
const HYDRATION_TIMEOUT = 10_000;

/** 1600 px shows the header's "What's new" menu, which appears from 1536 px. */
const WIDTHS = [
  { height: 900, name: "desktop", width: 1600 },
  { height: 844, name: "phone", width: 390 },
] as const;

const SCHEMES = ["light", "dark"] as const;

type Scheme = (typeof SCHEMES)[number];

/** Clicks a control once React owns it: a click before hydration is dropped. */
async function clickHydrated(control: Locator): Promise<void> {
  await expect
    .poll(
      () =>
        control.evaluate((element) =>
          Object.keys(element).some((key) => key.startsWith("__reactProps$")),
        ),
      { message: "the control is hydrated", timeout: HYDRATION_TIMEOUT },
    )
    .toBe(true);
  await control.click();
}

/** Opens the site switcher in the header title. */
async function openSwitcher(page: Page): Promise<string> {
  const title = page.locator('[aria-controls="site-network"]');
  await clickHydrated(title);
  await expect(title).toHaveAttribute("aria-expanded", "true");
  return "switcher open";
}

/** Opens the docs sidebar where it is a drawer, then the search dialog over it. */
async function openSearchOverSidebar(page: Page): Promise<string> {
  const toggle = page.locator('[aria-controls="site-sidebar"]');
  if (!(await page.locator("#site-sidebar").isVisible())) {
    await clickHydrated(toggle);
    await expect(page.locator("#site-sidebar")).toBeVisible();
  }
  await clickHydrated(
    page.getByRole("banner").getByRole("button", { name: "Search..." }),
  );
  await expect(page.getByRole("dialog")).toBeVisible();
  return "sidebar and search dialog open";
}

/** Opens the "What's new" menu where the header shows it, else the site menu. */
async function openHeaderMenu(page: Page): Promise<string> {
  const whatsNew = page.getByRole("button", { name: "What's new" });
  if (await whatsNew.isVisible()) {
    await clickHydrated(whatsNew);
    await expect(page.getByRole("menu")).toBeVisible();
    return "What's new menu open";
  }
  await clickHydrated(page.locator('[aria-controls="site-menu"]'));
  await expect(page.locator("#site-menu")).toBeVisible();
  return "site menu open";
}

type KeyPage = {
  /** Fewest layers the page must show, so a glass scope that never turned on fails too. */
  readonly atLeast: number;
  readonly open?: (page: Page) => Promise<string>;
  readonly path: string;
};

/**
 * The site pages with their overlays open, and the embeds of the glass
 * components with the most layers. `/components` is left out: its gallery
 * mounts about 400 preview iframes.
 */
const KEY_PAGES: readonly KeyPage[] = [
  { atLeast: 0, open: openSwitcher, path: "/" },
  { atLeast: 3, open: openSearchOverSidebar, path: "/docs/installation" },
  { atLeast: 0, open: openHeaderMenu, path: "/components/button" },
  { atLeast: 5, path: "/embed/progressive-blur" },
  { atLeast: 1, path: "/embed/liquid-glass" },
  { atLeast: 1, path: "/embed/dock" },
  { atLeast: 1, path: "/embed/floating-navbar" },
];

/** An embed takes its theme from the query; a site page from the color scheme. */
function url(path: string, scheme: Scheme): string {
  return path.startsWith("/embed/") && scheme === "dark"
    ? `${path}?theme=dark`
    : path;
}

/**
 * Describes each element, or `::before` / `::after` of one, that is rendered,
 * meets the viewport and has a `backdrop-filter` (or the `-webkit-` one) other
 * than `none`.
 */
function blurredLayers(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const layers: string[] = [];
    for (const element of document.querySelectorAll("*")) {
      const box = element.getBoundingClientRect();
      const onScreen =
        element.checkVisibility({ visibilityProperty: true }) &&
        box.width > 0 &&
        box.height > 0 &&
        box.right > 0 &&
        box.bottom > 0 &&
        box.left < window.innerWidth &&
        box.top < window.innerHeight;
      if (!onScreen) continue;
      for (const pseudo of [null, "::before", "::after"]) {
        const style = getComputedStyle(element, pseudo);
        const filter =
          style.backdropFilter === "none" || style.backdropFilter === ""
            ? style.getPropertyValue("-webkit-backdrop-filter")
            : style.backdropFilter;
        if (filter !== "none" && filter !== "") {
          const name = `${element.tagName.toLowerCase()}${pseudo ?? ""}`;
          const classes = element.getAttribute("class")?.slice(0, 60) ?? "";
          layers.push(`${name}.${classes.replaceAll(" ", ".")} (${filter})`);
        }
      }
    }
    return layers;
  });
}

test.describe("blurred layers on key pages stay within the glass budget", () => {
  for (const scheme of SCHEMES) {
    for (const { height, name, width } of WIDTHS) {
      for (const { atLeast, open, path } of KEY_PAGES) {
        test(`${path} at ${name} width, ${scheme}`, async ({ page }) => {
          await page.emulateMedia({ colorScheme: scheme });
          await page.setViewportSize({ height, width });
          await page.goto(url(path, scheme));
          await page.evaluate(() => {
            document.documentElement.dataset.glass = "on";
          });
          if (scheme === "dark") {
            await expect(page.locator(".dark").first()).toBeAttached();
          }
          const state = open ? await open(page) : "nothing open";
          await expect(page.locator("html")).toHaveAttribute(
            "data-glass",
            "on",
          );

          const layers = await blurredLayers(page);
          const where = `${path} at ${String(width)} px, ${scheme}, ${state}`;
          const list = layers.map((layer) => `\n  ${layer}`).join("");
          expect(
            layers.length,
            `${where}: ${String(layers.length)} blurred layers on screen, budget ${String(MAX_BLURRED_LAYERS)} (DESIGN.md, Backdrop-filter budget):${list}`,
          ).toBeLessThanOrEqual(MAX_BLURRED_LAYERS);
          expect(
            layers.length,
            `${where}: expected at least ${String(atLeast)} blurred layers, so the glass scope is on:${list}`,
          ).toBeGreaterThanOrEqual(atLeast);
        });
      }
    }
  }
});
