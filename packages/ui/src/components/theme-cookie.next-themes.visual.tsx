import { expect } from "@playwright/experimental-ct-react";
import { test } from "../../playwright/ct";
import type { BrowserContext, Frame, Page } from "playwright/test";

import {
  ThemeCookieApp,
  ThemeCookieVisit,
} from "./theme-cookie.next-themes.visual.fixture";

/**
 * The theme cookie in a real browser with the real `next-themes`: the cookie
 * seeds the first paint, a theme change writes it, and a plain visit does not.
 * A "visit" is a document the browser parses, scripts included, as it would
 * from a server. Assertions on classes and cookies, not screenshots, so the
 * suite needs no baselines.
 *
 *   pnpm -F @vllnt/ui test:visual:next-themes
 */

const NAME = "site-theme";
const MAX_AGE = 600;
const FLAWLESS = expect.stringMatching(/^dark(\|dark)*$/);

const errors: string[] = [];

function cookieOf(value: string): {
  domain: string;
  name: string;
  path: string;
  value: string;
} {
  return { domain: "localhost", name: NAME, path: "/", value };
}

async function frameOfVisit(page: Page): Promise<Frame> {
  const handle = await page.locator('iframe[title="visit"]').elementHandle();
  const frame = await handle?.contentFrame();
  if (!frame) {
    throw new Error("The visit has no frame");
  }
  return frame;
}

/** What the visit recorded, once its first animation frame has run. */
async function probeOfVisit(page: Page): Promise<unknown> {
  const frame = await frameOfVisit(page);
  const read = (): Promise<string> =>
    frame.evaluate(() => {
      const probe: unknown = Reflect.get(window, "__probe");
      const log: unknown = Reflect.get(Object(probe), "log");
      return JSON.stringify({
        ...Object(probe),
        log: Array.isArray(log) ? log.join("|") : "",
      });
    });
  await expect.poll(read).toContain('"firstFrame":"');
  const text = await read();
  const probe: unknown = JSON.parse(text);
  return probe;
}

async function savedCookies(context: BrowserContext): Promise<unknown[]> {
  return context.cookies();
}

test.beforeEach(({ page }) => {
  errors.length = 0;
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(message.text());
    }
  });
  page.on("pageerror", (error) => {
    errors.push(error.message);
  });
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

test.describe("A visit to an app that reads the cookie", () => {
  test("paints the shared theme first, with no flash", async ({
    context,
    mount,
    page,
  }) => {
    await context.addCookies([cookieOf("dark")]);
    await mount(<ThemeCookieVisit cookieName={NAME} kind="full" />);
    expect(await probeOfVisit(page)).toMatchObject({
      beforeContent: "dark",
      domContentLoaded: "dark",
      firstFrame: "dark",
      log: FLAWLESS,
      stored: "dark",
    });
  });

  test("paints it in the static shell too, and only reads the cookie", async ({
    context,
    mount,
    page,
  }) => {
    const soon = Math.floor(Date.now() / 1000) + 3600;
    await context.addCookies([{ ...cookieOf("dark"), expires: soon }]);
    const before = await savedCookies(context);
    await mount(<ThemeCookieVisit cookieName={NAME} kind="static" />);
    expect(await probeOfVisit(page)).toMatchObject({
      beforeContent: "dark",
      firstFrame: "dark",
      log: FLAWLESS,
      stored: "dark",
    });
    expect(await savedCookies(context)).toEqual(before);
  });

  test("keeps the default when the cookie holds no known theme", async ({
    context,
    mount,
    page,
  }) => {
    await context.addCookies([cookieOf("purple")]);
    await mount(<ThemeCookieVisit cookieName={NAME} kind="full" />);
    expect(await probeOfVisit(page)).toMatchObject({
      firstFrame: "light",
      stored: null,
    });
  });

  test("sets no cookie on a plain visit", async ({ context, mount, page }) => {
    await mount(<ThemeCookieVisit cookieName={NAME} kind="full" />);
    expect(await probeOfVisit(page)).toMatchObject({
      cookie: "",
      firstFrame: "light",
      stored: null,
    });
    expect(await savedCookies(context)).toEqual([]);
  });
});

test.describe("A visit to an app without themeCookie", () => {
  test("ignores the cookie, as before", async ({ context, mount, page }) => {
    await context.addCookies([cookieOf("dark")]);
    await mount(<ThemeCookieVisit cookieName={NAME} kind="none" />);
    expect(await probeOfVisit(page)).toMatchObject({
      firstFrame: "light",
      stored: null,
    });
  });
});

test.describe("An app that hydrates the shell", () => {
  test("sets no cookie on a plain visit", async ({ context, mount, page }) => {
    await mount(<ThemeCookieApp cookieName={NAME} maxAge={MAX_AGE} />);
    await expect(page.getByRole("radio", { name: "System" })).toBeChecked();
    expect(await page.evaluate(() => document.cookie)).toBe("");
    expect(await savedCookies(context)).toEqual([]);
  });

  test("writes the cookie when the visitor changes the theme", async ({
    context,
    mount,
    page,
  }) => {
    await mount(<ThemeCookieApp cookieName={NAME} maxAge={MAX_AGE} />);
    await expect(page.getByRole("radio", { name: "System" })).toBeChecked();

    await page.getByRole("radio", { name: "Dark" }).click();
    await expect
      .poll(() => page.evaluate(() => document.cookie))
      .toBe(`${NAME}=dark`);
    const [saved] = await context.cookies();
    expect(saved).toMatchObject({
      domain: "localhost",
      httpOnly: false,
      name: NAME,
      path: "/",
      sameSite: "Lax",
      secure: false,
      value: "dark",
    });
    const lifetime = (saved?.expires ?? 0) - Date.now() / 1000;
    expect(lifetime).toBeGreaterThan(MAX_AGE - 30);
    expect(lifetime).toBeLessThanOrEqual(MAX_AGE);

    await page.getByRole("radio", { name: "Light" }).click();
    await expect
      .poll(() => page.evaluate(() => document.cookie))
      .toBe(`${NAME}=light`);

    await page.getByRole("radio", { name: "System" }).click();
    await expect
      .poll(() => page.evaluate(() => document.cookie))
      .toBe(`${NAME}=system`);
  });

  test("hands the choice to the next visit, which has only the cookie", async ({
    mount,
    page,
  }) => {
    await mount(<ThemeCookieApp cookieName={NAME} maxAge={MAX_AGE} />);
    await expect(page.getByRole("radio", { name: "System" })).toBeChecked();
    await page.getByRole("radio", { name: "Dark" }).click();
    await expect
      .poll(() => page.evaluate(() => document.cookie))
      .toBe(`${NAME}=dark`);

    await page.evaluate(() => {
      localStorage.clear();
    });
    await page.getByRole("button", { name: "Open a visit" }).click();
    expect(await probeOfVisit(page)).toMatchObject({
      beforeContent: "dark",
      firstFrame: "dark",
      log: FLAWLESS,
      stored: "dark",
    });
  });
});
