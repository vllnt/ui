import { expect, test } from "@playwright/experimental-ct-react";
import type { Locator } from "playwright";

import { contrast } from "../../../lib/__tests__/contrast";
import { VideoEmbed } from "./video-embed";

// A blank cross-origin document. The fragment absorbs the autoplay suffix.
const blankPlayer = "data:text/html,%3Ctitle%3EBlank%20player%3C%2Ftitle%3E#";

async function expectVisibleRing(wrapper: Locator) {
  await expect
    .poll(async () => {
      const { ring, surface } = await wrapper.evaluate((element) => {
        const shadow = getComputedStyle(element).boxShadow;
        const ringColor = /(\w+\([^()]*\)) 0px 0px 0px 2px(?:,|$)/.exec(
          shadow,
        )?.[1];
        const surfaceColor = getComputedStyle(document.body).backgroundColor;

        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 1;
        const context = canvas.getContext("2d")!;
        const pixel = () => Array.from(context.getImageData(0, 0, 1, 1).data);
        context.fillStyle = surfaceColor;
        context.fillRect(0, 0, 1, 1);
        const surface = pixel();
        if (ringColor) {
          // Paint over the surrounding surface so a transparent ring measures 1:1.
          context.fillStyle = ringColor;
          context.fillRect(0, 0, 1, 1);
        }
        return { ring: pixel(), surface };
      });
      return contrast(ring, surface);
    }, { message: "Focus ring contrast against the surrounding surface" })
    .toBeGreaterThanOrEqual(3);
}

for (const theme of ["light", "dark"]) {
  test.describe(theme, () => {
    test.beforeEach(async ({ page }) => {
      await page.evaluate((mode) => {
        document.documentElement.classList.toggle("dark", mode === "dark");
      }, theme);
    });

    test("shows a visible ring when Tab reaches the play button", async ({
      mount,
      page,
    }) => {
      await mount(
        <>
          <button type="button">Before player</button>
          <VideoEmbed src={blankPlayer} title="Demo video" type="custom" />
        </>,
      );

      const play = page.getByRole("button", { name: "Play video: Demo video" });
      const wrapper = play.locator("..");
      await expect(wrapper).toHaveCSS("box-shadow", "none");

      await page.getByRole("button", { name: "Before player" }).click();
      await page.keyboard.press("Tab");
      await expect(play).toBeFocused();
      await expectVisibleRing(wrapper);
    });

    test.describe("two activated players", () => {
      test.beforeEach(async ({ mount, page }) => {
        await mount(
          <>
            <button type="button">Before players</button>
            <VideoEmbed src={blankPlayer} title="First video" type="custom" />
            <VideoEmbed src={blankPlayer} title="Second video" type="custom" />
            <button type="button">After players</button>
            <iframe src="data:text/html,%3Cinput%3E" title="Unrelated form" />
          </>,
        );

        const first = page.getByTitle("First video");
        const second = page.getByTitle("Second video");
        const firstWrapper = first.locator("..");
        const secondWrapper = second.locator("..");

        await page.getByRole("button", { name: "Play video: First video" }).click();
        await page.getByRole("button", { name: "Play video: Second video" }).click();
        await expect(first.contentFrame().locator("title")).toHaveCount(1);
        await expect(second.contentFrame().locator("title")).toHaveCount(1);
        await expect(firstWrapper).toHaveCSS("box-shadow", "none");
        await expect(secondWrapper).toHaveCSS("box-shadow", "none");
      });

      test("moves the visible ring on Tab and Shift+Tab between players", async ({
        page,
      }) => {
        const first = page.getByTitle("First video");
        const second = page.getByTitle("Second video");
        const firstWrapper = first.locator("..");
        const secondWrapper = second.locator("..");
        const before = page.getByRole("button", { name: "Before players" });

        await before.click();
        await page.keyboard.press("Tab");
        await expect(first).toBeFocused();
        await expectVisibleRing(firstWrapper);
        await expect(secondWrapper).toHaveCSS("box-shadow", "none");

        await page.keyboard.press("Tab");
        await expect(second).toBeFocused();
        await expectVisibleRing(secondWrapper);
        await expect(firstWrapper).toHaveCSS("box-shadow", "none");

        await page.keyboard.press("Shift+Tab");
        await expect(first).toBeFocused();
        await expectVisibleRing(firstWrapper);
        await expect(secondWrapper).toHaveCSS("box-shadow", "none");

        await page.keyboard.press("Shift+Tab");
        await expect(before).toBeFocused();
        await expect(firstWrapper).toHaveCSS("box-shadow", "none");
      });

      for (const [key, from, to] of [
        ["Tab", "First video", "Second video"],
        ["Shift+Tab", "Second video", "First video"],
      ] as const) {
        test(`shows the ring on ${key} after entering by pointer`, async ({
          page,
        }) => {
          const start = page.getByTitle(from);
          const destination = page.getByTitle(to);
          await page.getByRole("button", { name: "Before players" }).click();
          await start.click();
          await expect(start).toBeFocused();
          await expect(start.locator("..")).toHaveCSS("box-shadow", "none");

          await page.keyboard.press(key);
          await expect(destination).toBeFocused();
          await expectVisibleRing(destination.locator(".."));
          await expect(start.locator("..")).toHaveCSS("box-shadow", "none");
        });
      }

      test("stops scheduling animation frames when an unrelated iframe has focus", async ({
        page,
      }) => {
        const player = page.getByTitle("First video");
        await player.click();
        await expect(player).toBeFocused();

        const form = page.getByTitle("Unrelated form");
        await form.contentFrame().locator("input").click();
        await expect(form).toBeFocused();

        const scheduled = await page.evaluate(async () => {
          const requestFrame = window.requestAnimationFrame.bind(window);
          const nextFrame = () => new Promise<void>((resolve) => {
            requestFrame(() => resolve());
          });
          // Let the observer process the transfer before sampling subsequent frames.
          await nextFrame();

          const original = window.requestAnimationFrame;
          let count = 0;
          window.requestAnimationFrame = (callback) => {
            count += 1;
            return requestFrame(callback);
          };
          try {
            await nextFrame();
            await nextFrame();
            await nextFrame();
            return count;
          } finally {
            window.requestAnimationFrame = original;
          }
        });
        expect(scheduled).toBe(0);
      });
    });
  });
}
