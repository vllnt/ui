import { expect } from "@playwright/experimental-ct-react";
import { test } from "../../../../playwright/ct";
import type { Locator } from "playwright";

import { contrast } from "../../../lib/__tests__/contrast";
import { VideoEmbed } from "./video-embed";
import { PortalledPlayer } from "./video-embed-focus.visual.fixture";

// A blank cross-origin document. The fragment absorbs the autoplay suffix.
const blankPlayer = "data:text/html,%3Ctitle%3EBlank%20player%3C%2Ftitle%3E#";
const buttonPlayer =
  "data:text/html,%3Ctitle%3EPlayer%3C/title%3E%3Cbutton%3EControls%3C/button%3E#";

const frameTransfers = [
  ["Tab", "First video", "Second video"],
  ["Shift+Tab", "Second video", "First video"],
] as const;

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
    }, {
      message: "Focus ring contrast against the surrounding surface",
      timeout: 500,
      intervals: [25, 50, 100],
    })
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
      let unmountPlayers: () => Promise<void>;

      test.beforeEach(async ({ mount, page }) => {
        const component = await mount(
          <>
            <button type="button">Before players</button>
            <VideoEmbed src={blankPlayer} title="First video" type="custom" />
            <VideoEmbed src={blankPlayer} title="Second video" type="custom" />
            <button type="button">After players</button>
            <div data-testid="page-background" style={{ height: 64 }} />
            <iframe src="data:text/html,%3Cinput%3E" title="Unrelated form" />
          </>,
        );

        unmountPlayers = () => component.unmount();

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

      for (const [key, from, to] of frameTransfers) {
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

      for (const [key, from, to] of frameTransfers) {
        test(`shows the ring on ${key} before the first focus sample`, async ({
          page,
        }) => {
          const start = page.getByTitle(from);
          const destination = page.getByTitle(to);
          await page.getByRole("button", { name: "Before players" }).click();
          await start.scrollIntoViewIfNeeded();
          const bounds = await start.boundingBox();
          if (!bounds) throw new Error("Player is outside the viewport");

          // Pin time across the pointer and keyboard events, then run the timers.
          const time = new Date("2020-01-01");
          await page.clock.install({ time });
          await page.clock.pauseAt(time.getTime() + 1000);
          try {
            await page.mouse.click(
              bounds.x + bounds.width / 2,
              bounds.y + bounds.height / 2,
            );
            await expect(start).toBeFocused();
            await expect(start.locator("..")).toHaveCSS("box-shadow", "none");
            await page.keyboard.press(key);
            await expect(destination).toBeFocused();
            await page.clock.runFor(200);
          } finally {
            await page.clock.resume();
          }
          await expectVisibleRing(destination.locator(".."));
          await expect(start.locator("..")).toHaveCSS("box-shadow", "none");
        });
      }

      test.describe("on a tall page", () => {
        test.use({ viewport: { height: 1000, width: 400 } });

        test("drops the keyboard ring when a page click and a player click share one focus sample", async ({
          page,
        }) => {
          const first = page.getByTitle("First video");
          const second = page.getByTitle("Second video");
          const centerOf = async (target: Locator) => {
            const bounds = await target.boundingBox();
            if (!bounds) throw new Error("Target is outside the viewport");
            return [bounds.x + bounds.width / 2, bounds.y + bounds.height / 2] as const;
          };
          await page.getByRole("button", { name: "Before players" }).click();

          // Pin time from the first frame focus, so no sample runs between the clicks.
          const time = new Date("2020-01-01");
          await page.clock.install({ time });
          await page.clock.pauseAt(time.getTime() + 1000);
          try {
            await page.keyboard.press("Tab");
            await expect(first).toBeFocused();
            await expectVisibleRing(first.locator(".."));

            await page.mouse.click(...(await centerOf(page.getByTestId("page-background"))));
            await page.mouse.click(...(await centerOf(second)));
            await expect(second).toBeFocused();
            await page.clock.runFor(200);
          } finally {
            await page.clock.resume();
          }
          await expect(second.locator("..")).toHaveCSS("box-shadow", "none");
          await expect(first.locator("..")).toHaveCSS("box-shadow", "none");
        });
      });

      test("limits focus polling to frames and stops it when unmounted", async ({
        page,
      }) => {
        const count = await page.evaluateHandle(() => {
          let callbacks = 0;
          const setInterval = window.setInterval;
          Object.defineProperty(window, "setInterval", {
            value: (handler: TimerHandler, delay?: number, ...args: unknown[]) => {
              if (typeof handler !== "function") {
                return setInterval(handler, delay, ...args);
              }
              return setInterval(() => {
                callbacks += 1;
                handler(...args);
              }, delay);
            },
          });
          return {
            read: () => callbacks,
            restore: () => {
              window.setInterval = setInterval;
            },
          };
        });
        try {
          const foreign = page.getByTitle("Unrelated form");
          await foreign.contentFrame().locator("input").click();
          await expect(foreign).toBeFocused();
          const callbacks = () =>
            count.evaluate(async (counter) => {
              const start = counter.read();
              await new Promise((resolve) => window.setTimeout(resolve, 500));
              return counter.read() - start;
            });
          const whileForeign = await callbacks();
          expect(whileForeign).toBeGreaterThan(0);
          expect(whileForeign).toBeLessThanOrEqual(5);

          await page.getByRole("button", { name: "After players" }).click();
          expect(await callbacks()).toBe(0);

          await foreign.contentFrame().locator("input").click();
          await expect(foreign).toBeFocused();
          // React unmount must stop the timer without waiting for another focus event.
          await unmountPlayers();
          expect(await callbacks()).toBe(0);
        } finally {
          await count.evaluate((counter) => counter.restore());
          await count.dispose();
        }
      });
    });
  });
}

for (const theme of ["light", "dark"]) {
  test.describe(`${theme} portalled into another document`, () => {
    test.beforeEach(async ({ page }) => {
      await page.evaluate((mode) => {
        document.documentElement.classList.toggle("dark", mode === "dark");
      }, theme);
    });

    for (const [kind, src] of [
      ["blank", blankPlayer],
      ["button", buttonPlayer],
    ] as const) {
      test(`shows the ring on Tab for a ${kind} player`, async ({
        mount,
        page,
      }) => {
        await mount(<PortalledPlayer src={src} />);
        const host = page.frameLocator('iframe[title="Host document"]');
        await host
          .getByRole("button", { name: "Play video: Portalled video" })
          .click();
        const player = host.getByTitle("Portalled video");
        await expect(player.contentFrame().locator("title")).toHaveCount(1);
        await expect(player.locator("..")).toHaveCSS("box-shadow", "none");

        await host.getByRole("button", { name: "Before portalled player" }).click();
        await page.keyboard.press("Tab");
        await expect(player).toBeFocused();
        if (kind === "button") {
          await expect(player.contentFrame().getByRole("button")).toBeFocused();
        }
        await expectVisibleRing(player.locator(".."));
      });
    }

    test("shows no ring after a click on the player", async ({ mount, page }) => {
      await mount(<PortalledPlayer src={blankPlayer} />);
      const host = page.frameLocator('iframe[title="Host document"]');
      await host
        .getByRole("button", { name: "Play video: Portalled video" })
        .click();
      const player = host.getByTitle("Portalled video");
      await expect(player.contentFrame().locator("title")).toHaveCount(1);
      await player.click();
      await expect(player).toBeFocused();
      // Two focus samples later the ring is still off.
      await page.waitForTimeout(400);
      await expect(player.locator("..")).toHaveCSS("box-shadow", "none");
    });

    // Only the page window sees the key, so it needs its own listener.
    for (const [key, entry] of [
      ["Tab", "Before host document"],
      ["Shift+Tab", "After host document"],
    ] as const) {
      test(`shows the ring on ${key} from the page into a player with no host button`, async ({
        mount,
        page,
      }) => {
        await mount(<PortalledPlayer src={blankPlayer} withHostButton={false} />);
        const host = page.frameLocator('iframe[title="Host document"]');
        await host
          .getByRole("button", { name: "Play video: Portalled video" })
          .click();
        const player = host.getByTitle("Portalled video");
        await expect(player.contentFrame().locator("title")).toHaveCount(1);

        await page.getByRole("button", { name: entry }).click();
        await page.keyboard.press(key);
        await expect(player).toBeFocused();
        await expectVisibleRing(player.locator(".."));
      });
    }

    test("shows no ring after a click that follows the mount inside one focus sample", async ({
      mount,
      page,
    }) => {
      await mount(<PortalledPlayer src={blankPlayer} withPagePlayer />);
      await page.getByRole("button", { name: "Play video: Page video" }).click();
      await expect(
        page.getByTitle("Page video").contentFrame().locator("title"),
      ).toHaveCount(1);

      // Pin time so no sample runs between the mount and the click. Clicking
      // Play moved focus to the host iframe before the player existed.
      const host = page.frameLocator('iframe[title="Host document"]');
      const time = new Date("2020-01-01");
      await page.clock.install({ time });
      await page.clock.pauseAt(time.getTime() + 1000);
      try {
        await host
          .getByRole("button", { name: "Play video: Portalled video" })
          .click();
        const player = host.getByTitle("Portalled video");
        await expect(player.contentFrame().locator("title")).toHaveCount(1);
        await player.click();
        await expect(player).toBeFocused();
        await page.clock.runFor(200);
        await expect(player.locator("..")).toHaveCSS("box-shadow", "none");
      } finally {
        await page.clock.resume();
      }
    });

    // The page player's document sees the host iframe as its active element.
    for (const [first, second] of [
      ["Page video", "Portalled video"],
      ["Portalled video", "Page video"],
    ] as const) {
      test.describe(`a page player and a portalled player, ${first} activated first`, () => {
        test.use({ viewport: { height: 1000, width: 400 } });

        test.beforeEach(async ({ mount, page }) => {
          await mount(<PortalledPlayer src={blankPlayer} withPagePlayer />);
          const host = page.frameLocator('iframe[title="Host document"]');
          for (const title of [first, second]) {
            const scope = title === "Page video" ? page : host;
            await scope
              .getByRole("button", { name: `Play video: ${title}` })
              .click();
            await expect(
              scope.getByTitle(title).contentFrame().locator("title"),
            ).toHaveCount(1);
          }
        });

        test("shows no ring after a click on the portalled player", async ({
          page,
        }) => {
          const player = page
            .frameLocator('iframe[title="Host document"]')
            .getByTitle("Portalled video");
          await player.click();
          await expect(player).toBeFocused();
          // Two focus samples later the ring is still off.
          await page.waitForTimeout(400);
          await expect(player.locator("..")).toHaveCSS("box-shadow", "none");
          await expect(page.getByTitle("Page video").locator("..")).toHaveCSS(
            "box-shadow",
            "none",
          );
        });

        test("shows the ring on Tab to the portalled player", async ({
          page,
        }) => {
          const host = page.frameLocator('iframe[title="Host document"]');
          const player = host.getByTitle("Portalled video");
          await host
            .getByRole("button", { name: "Before portalled player" })
            .click();
          await page.keyboard.press("Tab");
          await expect(player).toBeFocused();
          await expectVisibleRing(player.locator(".."));
        });
      });
    }
  });
}

for (const [kind, src] of [
  ["blank", blankPlayer],
  ["button", buttonPlayer],
] as const) {
  for (const [key, , to] of frameTransfers) {
    test(`moves focus from an unrelated iframe to a ${kind} player on ${key}`, async ({
      mount,
      page,
    }) => {
      await mount(
        <>
          <button type="button">Before players</button>
          <VideoEmbed src={src} title="First video" type="custom" />
          <iframe src="data:text/html,%3Cinput%3E" title="Unrelated form" />
          <VideoEmbed src={src} title="Second video" type="custom" />
        </>,
      );
      for (const title of ["First video", "Second video"]) {
        await page.getByRole("button", { name: `Play video: ${title}` }).click();
        await expect(page.getByTitle(title).contentFrame().locator("title")).toHaveCount(1);
      }

      const foreign = page.getByTitle("Unrelated form");
      await foreign.contentFrame().locator("input").click();
      await expect(foreign).toBeFocused();
      const destination = page.getByTitle(to);
      await page.keyboard.press(key);
      await expect(destination).toBeFocused();
      if (kind === "button") {
        await expect(destination.contentFrame().getByRole("button")).toBeFocused();
      }
      await expectVisibleRing(destination.locator(".."));
    });
  }
}
