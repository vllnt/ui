import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AudioPlayer } from "./audio-player";

const audioElements: HTMLAudioElement[] = [];

function mediaElement() {
  const audio = audioElements.at(-1);
  if (!audio) throw new Error("Missing audio element");
  return audio;
}

describe("AudioPlayer", () => {
  beforeEach(() => {
    audioElements.length = 0;
    vi.stubGlobal("Audio", function TestAudio() {
      const audio = document.createElement("audio");
      vi.spyOn(audio, "load").mockImplementation(vi.fn());
      audioElements.push(audio);
      return audio;
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it("syncs play, seek and end state from the media element", () => {
    render(<AudioPlayer src="/episode.wav" />);
    const audio = mediaElement();
    const slider = screen.getByRole("slider", { name: "Seek audio" });
    expect(slider).toBeDisabled();

    Object.defineProperties(audio, {
      duration: { value: 200.5 },
      paused: { configurable: true, value: false },
    });
    const pause = vi.spyOn(audio, "pause").mockImplementation(() => {
      Object.defineProperty(audio, "paused", { value: true });
      fireEvent.pause(audio);
    });
    audio.currentTime = 65;
    fireEvent.loadedMetadata(audio);
    fireEvent.play(audio);
    expect(screen.getByRole("button", { name: "Pause audio" })).toBeEnabled();
    expect(slider).toBeEnabled();
    expect(slider).toHaveAttribute("aria-valuetext", "1:05 of 3:20");

    fireEvent.click(screen.getByRole("button", { name: "Pause audio" }));
    expect(pause).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Play audio" })).toBeEnabled();

    fireEvent.change(slider, { target: { value: "201" } });
    expect(audio.currentTime).toBe(200.5);
    fireEvent.ended(audio);
    expect(slider).toHaveAttribute("aria-valuetext", "3:20 of 3:20");
  });

  it("announces a rejected play request and allows retry", async () => {
    render(<AudioPlayer src="/episode.wav" />);
    const audio = mediaElement();
    const play = vi
      .spyOn(audio, "play")
      .mockRejectedValueOnce(new DOMException("Blocked", "NotAllowedError"))
      .mockResolvedValueOnce();
    const button = screen.getByRole("button", { name: "Play audio" });

    fireEvent.click(button);
    expect(
      await within(screen.getByRole("alert")).findByText(/try playing again/i),
    ).toBeVisible();

    fireEvent.click(button);
    expect(play).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("alert")).toBeEmptyDOMElement();
  });

  it("pauses a replaced source and ignores its pending rejection", async () => {
    const { rerender } = render(<AudioPlayer src="/first.wav" />);
    const oldAudio = mediaElement();
    const pause = vi.spyOn(oldAudio, "pause").mockImplementation(vi.fn());
    const pending = Promise.withResolvers<undefined>();
    vi.spyOn(oldAudio, "play").mockReturnValue(pending.promise);

    fireEvent.click(screen.getByRole("button", { name: "Play audio" }));
    Object.defineProperties(oldAudio, {
      duration: { value: 200 },
      paused: { value: false },
    });
    oldAudio.currentTime = 65;
    fireEvent.play(oldAudio);

    rerender(<AudioPlayer src="/second.wav" />);
    expect(pause).toHaveBeenCalledOnce();
    expect(mediaElement()).toHaveAttribute("src", "/second.wav");
    expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", "0");
    expect(screen.getByRole("button", { name: "Play audio" })).toBeEnabled();

    await act(async () => {
      pending.reject(new Error("Stale request"));
    });
    expect(screen.getByRole("alert")).toBeEmptyDOMElement();
  });

  it("disables controls after a media error and clears the alert for a new source", () => {
    const { rerender } = render(<AudioPlayer src="/broken.wav" />);
    const audio = mediaElement();
    Object.defineProperty(audio, "error", { value: { code: 4 } });
    fireEvent.error(audio);

    expect(screen.getByRole("alert")).toHaveTextContent(
      /audio could not be loaded/i,
    );
    expect(screen.getByRole("button", { name: "Play audio" })).toBeDisabled();
    expect(screen.getByRole("slider")).toBeDisabled();

    rerender(<AudioPlayer src="/working.wav" />);
    expect(screen.getByRole("alert")).toBeEmptyDOMElement();
    expect(screen.getByRole("button", { name: "Play audio" })).toBeEnabled();
  });

  it("updates the live region once across unrelated rerenders", async () => {
    const { rerender } = render(
      <AudioPlayer src="/broken.wav" transcript="Example transcript" />,
    );
    const alert = screen.getByRole("alert");
    const announcements: string[] = [];
    const observer = new MutationObserver(() => {
      if (alert.textContent) announcements.push(alert.textContent);
    });
    observer.observe(alert, {
      characterData: true,
      childList: true,
      subtree: true,
    });

    try {
      const audio = mediaElement();
      Object.defineProperty(audio, "error", { value: { code: 4 } });
      await act(async () => {
        fireEvent.error(audio);
      });
      await act(async () => {
        rerender(
          <AudioPlayer
            src="/broken.wav"
            title="Updated"
            transcript="Example transcript"
          />,
        );
      });
      await act(async () => {
        fireEvent.click(
          screen.getByRole("button", { name: "Show transcript" }),
        );
      });

      expect(screen.getByRole("alert")).toBe(alert);
      expect(announcements).toEqual([
        "Audio could not be loaded. Check the audio source.",
      ]);
    } finally {
      observer.disconnect();
    }
  });
});
