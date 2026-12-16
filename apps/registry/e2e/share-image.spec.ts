import { expect, type Page, test } from "@playwright/test";

/**
 * The "Image" button of a component page: the dialog shows the share card,
 * Download PNG saves it under the versioned name, and Copy image falls back to
 * a download when the browser refuses the clipboard write.
 */

const VIEWPORTS = [
  { height: 800, name: "desktop", width: 1280 },
  { height: 812, name: "mobile", width: 375 },
] as const;

const SCHEMES = ["light", "dark"] as const;

const FALLBACK_MESSAGE =
  "Could not copy the image, so it was downloaded instead.";

/** Console errors and uncaught page errors seen while the test runs. */
function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => {
    errors.push(error.message);
  });
  return errors;
}

/**
 * Makes `navigator.clipboard.write` reject, as a browser that refuses the
 * write does. It runs in every frame, and the preview iframes have no
 * clipboard, so it skips those.
 */
function refuseClipboardWrites(): void {
  if (!("clipboard" in navigator)) return;
  Object.defineProperty(navigator.clipboard, "write", {
    value: () => Promise.reject(new DOMException("Denied", "NotAllowedError")),
  });
}

/** Makes `navigator.clipboard.writeText` reject, in frames with a clipboard. */
function refuseClipboardText(): void {
  if (!("clipboard" in navigator)) return;
  Object.defineProperty(navigator.clipboard, "writeText", {
    value: () => Promise.reject(new DOMException("Denied", "NotAllowedError")),
  });
}

async function openImageDialog(page: Page): Promise<void> {
  await page.goto("/components/button");
  await page.getByRole("button", { exact: true, name: "Image" }).click();
  await expect(
    page.getByRole("dialog", { name: "Share image of Button" }),
  ).toBeVisible();
}

for (const viewport of VIEWPORTS) {
  for (const colorScheme of SCHEMES) {
    test.describe(`${viewport.name} ${colorScheme}`, () => {
      test.use({
        colorScheme,
        viewport: { height: viewport.height, width: viewport.width },
      });

      test("shows the card and downloads it under the versioned name", async ({
        page,
      }) => {
        const errors = collectErrors(page);
        await openImageDialog(page);

        const dialog = page.getByRole("dialog");
        const preview = dialog.getByRole("img", { name: /^Button component/u });
        await expect(preview).toBeVisible();
        await expect
          .poll(() => preview.evaluate((image: HTMLImageElement) => image.naturalWidth))
          .toBe(1200);

        const downloadPromise = page.waitForEvent("download");
        await dialog.getByRole("link", { name: "Download PNG" }).click();
        const download = await downloadPromise;
        expect(download.suggestedFilename()).toMatch(
          /^button-vllnt-ui-v\d+\.\d+\.\d+.*\.png$/u,
        );

        expect(errors).toEqual([]);
      });
    });
  }
}

test("Copy image falls back to a download when the clipboard refuses", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.addInitScript(refuseClipboardWrites);
  await openImageDialog(page);

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { exact: true, name: "Copy image" }).click();
  const download = await downloadPromise;

  expect(download.suggestedFilename()).toMatch(/^button-vllnt-ui-v.+\.png$/u);
  await expect(
    page.locator("li").filter({ hasText: FALLBACK_MESSAGE }),
  ).toBeVisible();
  await expect(
    page.getByRole("status").filter({ hasText: FALLBACK_MESSAGE }),
  ).toHaveText(FALLBACK_MESSAGE);
  expect(errors).toEqual([]);
});

test("Copy image link copies the absolute card URL", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openImageDialog(page);

  await page.getByRole("button", { name: "Copy image link" }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());

  expect(copied).toMatch(/\/api\/og\?.*slug=button/u);
  expect(copied).toContain("v=");
});

test("Escape closes the dialog and returns focus to the Image button", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openImageDialog(page);

  await page.keyboard.press("Escape");

  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(
    page.getByRole("button", { exact: true, name: "Image" }),
  ).toBeFocused();
  expect(errors).toEqual([]);
});

test("Copy image link shows an error toast when the clipboard refuses", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.addInitScript(refuseClipboardText);
  await openImageDialog(page);

  await page.getByRole("button", { name: "Copy image link" }).click();

  await expect(
    page.locator("li").filter({ hasText: "Could not copy the image link." }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Copy image link" }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
