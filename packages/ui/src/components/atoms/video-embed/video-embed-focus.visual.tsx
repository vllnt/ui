import { expect, test } from "@playwright/experimental-ct-react";

import { VideoEmbed } from "./video-embed";

test("shows a focus ring when Tab reaches the activated player", async ({
  mount,
  page,
}) => {
  await mount(
    <>
      <button type="button">Before player</button>
      <VideoEmbed
        src="data:text/html,%3Ctitle%3EBlank%20player%3C%2Ftitle%3E#"
        title="Demo video"
        type="custom"
      />
      <button type="button">After player</button>
    </>,
  );

  await page.getByRole("button", { name: "Play video: Demo video" }).click();
  const player = page.getByTitle("Demo video");
  const wrapper = player.locator("..");
  await expect(player.contentFrame().locator("title")).toHaveCount(1);
  await expect(wrapper).toHaveCSS("box-shadow", "none");

  await page.getByRole("button", { name: "Before player" }).click();
  await page.keyboard.press("Tab");
  await expect(player).toBeFocused();
  await expect(wrapper).toHaveCSS("box-shadow", /0px 0px 0px 2px/);

  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "After player" })).toBeFocused();
  await expect(wrapper).toHaveCSS("box-shadow", "none");

  await player.click();
  await expect(player).toBeFocused();
  await expect(wrapper).toHaveCSS("box-shadow", "none");
});
