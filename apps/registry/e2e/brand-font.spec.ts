import { expect, type Page, test } from "@playwright/test";

/**
 * The theme's font stack starts with "JetBrains Mono". The site serves the
 * faces itself, so a component page and an embed render in it, with no font
 * request to another host.
 */

const PAGES = ["/components/button", "/embed/button"] as const;
const WEIGHTS = ["400", "500", "600"] as const;

type FontState = {
  readonly checks: Record<string, boolean>;
  readonly family: string;
  readonly loaded: string[];
};

async function readFonts(page: Page): Promise<FontState> {
  return page.evaluate(async (weights) => {
    await document.fonts.ready;
    await Promise.all(
      weights.map((weight) =>
        document.fonts.load(`${weight} 1em "JetBrains Mono"`),
      ),
    );
    return {
      checks: Object.fromEntries(
        weights.map((weight) => [
          weight,
          document.fonts.check(`${weight} 1em "JetBrains Mono"`),
        ]),
      ),
      family: getComputedStyle(document.body).fontFamily,
      loaded: [...document.fonts]
        .filter(
          (face) =>
            face.family.replaceAll('"', "") === "JetBrains Mono" &&
            face.status === "loaded",
        )
        .map((face) => face.weight)
        .sort(),
    };
  }, WEIGHTS);
}

for (const path of PAGES) {
  test(`${path} renders in the self-hosted JetBrains Mono`, async ({
    page,
  }) => {
    const fontRequests: string[] = [];
    page.on("request", (request) => {
      if (request.resourceType() === "font") fontRequests.push(request.url());
    });

    await page.goto(path);
    const fonts = await readFonts(page);

    expect(fonts.family).toMatch(/^"?JetBrains Mono"?,/u);
    expect(fonts.checks).toEqual({ 400: true, 500: true, 600: true });
    expect(fonts.loaded).toEqual(["400", "500", "600"]);

    const origin = new URL(page.url()).origin;
    expect(fontRequests.length).toBeGreaterThan(0);
    for (const url of fontRequests) {
      expect(new URL(url).origin).toBe(origin);
      expect(url).toMatch(/\/_next\/static\/media\/.+\.woff2$/u);
    }
  });
}
