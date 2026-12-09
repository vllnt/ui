import { readFile } from "node:fs/promises";

import { expect } from "@playwright/experimental-ct-react";

import { test } from "../../../../playwright/ct";
import { AudioPlayer } from "./audio-player";

const audioFile = new URL("./test-assets/silence.wav", import.meta.url);
const first = "/audio-player-fixture/first.wav";
const second = "/audio-player-fixture/second.wav";
const broken = "/audio-player-fixture/broken.wav";

test.beforeEach(async ({ page }) => {
  const audio = await readFile(audioFile);
  await page.route("**/audio-player-fixture/*.wav", async (route) => {
    if (new URL(route.request().url()).pathname === broken) {
      await route.fulfill({ status: 204 });
      return;
    }
    // Chromium seeks media loaded over HTTP using byte-range responses.
    const range = /^bytes=(\d+)-(\d*)$/.exec(
      route.request().headers().range ?? "",
    );
    const headers: Record<string, string> = { "accept-ranges": "bytes" };
    if (range) {
      const start = Number(range[1]);
      const end = range[2]
        ? Math.min(Number(range[2]), audio.length - 1)
        : audio.length - 1;
      headers["content-range"] = `bytes ${start}-${end}/${audio.length}`;
      await route.fulfill({
        body: audio.subarray(start, end + 1),
        contentType: "audio/wav",
        headers,
        status: 206,
      });
      return;
    }
    await route.fulfill({ body: audio, contentType: "audio/wav", headers });
  });
});

test("plays a URL and toggles playback with Space and Enter", async ({
  mount,
}) => {
  const player = await mount(<AudioPlayer src={first} />);
  const play = player.getByRole("button", { name: "Play audio" });
  const pause = player.getByRole("button", { name: "Pause audio" });
  const slider = player.getByRole("slider");
  await expect(slider).toBeEnabled();

  await play.press("Space");
  await expect(pause).toBeFocused();
  await pause.press("Enter");
  await expect(play).toBeFocused();

  await play.press("Enter");
  await expect(pause).toBeFocused();
  await pause.press("Space");
  await expect(play).toBeFocused();

  await play.click();
  await expect(slider).toHaveAttribute("aria-valuetext", "0:02 of 0:02");
  await expect(play).toBeVisible();
});

test("seeks with arrows, Home and End and updates the spoken value", async ({
  mount,
}) => {
  const player = await mount(<AudioPlayer src={first} />);
  const slider = player.getByRole("slider", { name: "Seek audio" });
  await expect(slider).toBeEnabled();
  await expect(slider).toHaveAttribute("aria-valuetext", "0:00 of 0:02");

  await slider.press("ArrowRight");
  await expect(slider).toHaveAttribute("aria-valuenow", "1");
  await expect(slider).toHaveAttribute("aria-valuetext", "0:01 of 0:02");

  await slider.press("ArrowLeft");
  await expect(slider).toHaveAttribute("aria-valuetext", "0:00 of 0:02");

  await slider.press("End");
  await expect(slider).toHaveAttribute("aria-valuetext", "0:02 of 0:02");

  await slider.press("Home");
  await expect(slider).toHaveAttribute("aria-valuetext", "0:00 of 0:02");
});

test("keeps the native seek input hittable in each input mode", async ({
  mount,
  page,
}) => {
  const player = await mount(<AudioPlayer className="w-44" src={first} />);
  const slider = player.getByRole("slider", { name: "Seek audio" });
  await expect(slider).toHaveAttribute("type", "range");
  await expect(slider).toBeEnabled();

  const targetSizes = { pointer: 24, touch: 44, spatial: 60 };
  for (const [mode, minimum] of Object.entries(targetSizes)) {
    await test.step(`${mode} has a ${minimum}px hit target`, async () => {
      await page.evaluate((inputMode) => {
        document.documentElement.dataset.input = inputMode;
      }, mode);
      await slider.press("Home");
      await expect(slider).toHaveCSS("outline-style", "solid");
      const { width, height, hit } = await slider.evaluate((input, size) => {
        const box = input.getBoundingClientRect();
        const offset = size / 2 - 1;
        const x = box.x + box.width / 2;
        const y = box.y + box.height / 2;
        const corners: [number, number][] = [
          [x - offset, y - offset],
          [x + offset, y - offset],
          [x - offset, y + offset],
          [x + offset, y + offset],
        ];
        return {
          width: box.width,
          height: box.height,
          hit: corners.every(
            ([left, top]) => document.elementFromPoint(left, top) === input,
          ),
        };
      }, minimum);

      expect(width).toBeGreaterThanOrEqual(minimum);
      expect(height).toBeGreaterThanOrEqual(minimum);
      expect(hit).toBe(true);
      await slider.click({ position: { x: width / 2, y: 1 } });
      await expect(slider).toHaveAttribute("aria-valuetext", "0:01 of 0:02");
    });
  }
});

test("opens and closes the optional transcript with the keyboard", async ({
  mount,
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const player = await mount(
    <AudioPlayer src={first} transcript={<p>The example transcript.</p>} />,
  );
  const show = player.getByRole("button", { name: "Show transcript" });
  const transcriptId = await show.getAttribute("aria-controls");
  expect(transcriptId).toBeTruthy();
  const transcript = player.locator(`[id="${transcriptId}"]`);
  await expect(transcript).toHaveCount(1);
  await expect(transcript).toContainText("The example transcript.");
  await expect(show).toHaveCSS("transition-property", "none");
  await expect(transcript).toBeHidden();
  await expect(show).toHaveAttribute("aria-expanded", "false");

  await show.press("Enter");
  const hide = player.getByRole("button", { name: "Hide transcript" });
  await expect(transcript).toBeVisible();
  await expect(hide).toHaveAttribute("aria-expanded", "true");
  await expect(hide).toBeFocused();

  await hide.press("Space");
  await expect(transcript).toBeHidden();
  await expect(show).toHaveAttribute("aria-expanded", "false");
});

test("resets playback on a source change and announces a broken source", async ({
  mount,
  page,
}) => {
  const player = await mount(<AudioPlayer src={first} />);
  const slider = player.getByRole("slider");
  await expect(slider).toBeEnabled();
  await slider.press("ArrowRight");
  await expect(slider).toHaveAttribute("aria-valuetext", "0:01 of 0:02");

  await Promise.all([
    page.waitForRequest(
      (request) => new URL(request.url()).pathname === second,
    ),
    player.update(<AudioPlayer src={second} />),
  ]);
  await expect(slider).toHaveAttribute("aria-valuetext", "0:00 of 0:02");
  await expect(
    player.getByRole("button", { name: "Play audio" }),
  ).toBeEnabled();

  await player.update(<AudioPlayer src={broken} />);
  const alert = player.getByRole("alert");
  await expect(alert).toHaveText(
    "Audio could not be loaded. Check the audio source.",
  );
  await expect(alert).toBeVisible();
  await expect(slider).toBeDisabled();

  await player.update(<AudioPlayer src={first} />);
  await expect(slider).toBeEnabled();
  await expect(alert).toBeEmpty();
});
