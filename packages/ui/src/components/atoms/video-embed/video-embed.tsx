"use client";

import { useState } from "react";

import { Play, Video } from "lucide-react";

export type VideoEmbedProps = {
  aspectRatio?: "1/1" | "4/3" | "16/9";
  /** Accessible name of the play button. Defaults to `"Play video: <title>"`. */
  playLabel?: string;
  src: string;
  thumbnail?: string;
  title: string;
  type?: "custom" | "vimeo" | "youtube";
};

function getEmbedUrl(source: string, type: string): string {
  if (type === "youtube") {
    const videoId =
      /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([^&?]+)/.exec(
        source,
      )?.[1];
    return videoId ? `https://www.youtube.com/embed/${videoId}` : source;
  }
  if (type === "vimeo") {
    const videoId = /vimeo\.com\/(\d+)/.exec(source)?.[1];
    return videoId ? `https://player.vimeo.com/video/${videoId}` : source;
  }
  return source;
}

const activatedPlayers = new Set<Element | null>();

function observePlayerFocus(player: HTMLIFrameElement | null) {
  if (!player) return;
  const { ownerDocument } = player;
  const view = ownerDocument.defaultView;
  if (!view) return;
  activatedPlayers.add(player);

  let frameRequest = 0;
  let previousFocus: boolean | Element | null | undefined;

  const checkFocus = () => {
    const frame = ownerDocument.activeElement;

    // Chromium sends the parent no pointerdown, blur, or focus event for a
    // direct cross-origin transfer. A click may inherit the keyboard ring by design.
    if (frame !== previousFocus) {
      player.toggleAttribute(
        "data-kbd",
        frame === player && Boolean(previousFocus),
      );
      previousFocus = activatedPlayers.has(frame) && frame;
    }
    frameRequest = previousFocus ? view.requestAnimationFrame(checkFocus) : 0;
  };

  const start = (event: Event) => {
    if ("key" in event) {
      if (event.key !== "Tab") return;
      // Mark keyboard entry so the first frame can show a ring.
      previousFocus = true;
    }
    if (!frameRequest) frameRequest = view.requestAnimationFrame(checkFocus);
  };

  const listen = (method: "addEventListener" | "removeEventListener") => {
    view[method]("keydown", start, true);
    view[method]("blur", start);
  };
  listen("addEventListener");
  return () => {
    activatedPlayers.delete(player);
    listen("removeEventListener");
    view.cancelAnimationFrame(frameRequest);
  };
}

export function VideoEmbed({
  aspectRatio = "16/9",
  playLabel,
  src,
  thumbnail,
  title,
  type = "youtube",
}: VideoEmbedProps) {
  const [isPlaying, setIsPlaying] = useState(false);

  const aspectClass =
    aspectRatio === "16/9"
      ? "aspect-video"
      : aspectRatio === "4/3"
        ? "aspect-[4/3]"
        : "aspect-square";

  return (
    <div className="my-6">
      <div
        className={`relative rounded-lg overflow-hidden bg-muted border ring-ring has-[:focus-visible,[data-kbd]]:ring-2 ${aspectClass}`}
      >
        {isPlaying ? (
          <iframe
            allow="accelerometer;autoplay;clipboard-write;encrypted-media;gyroscope;picture-in-picture"
            allowFullScreen
            className="absolute inset-0 size-full"
            ref={observePlayerFocus}
            src={`${getEmbedUrl(src, type)}?autoplay=1`}
            title={title}
          />
        ) : (
          <button
            aria-label={playLabel ?? `Play video: ${title}`}
            className="absolute inset-0 size-full flex items-center justify-center group"
            onClick={() => {
              setIsPlaying(true);
            }}
            type="button"
          >
            {thumbnail ? (
              <img
                alt={title}
                className="absolute inset-0 size-full object-cover"
                src={thumbnail}
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-muted to-muted-foreground/20" />
            )}
            <div className="relative z-10 flex size-16 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform group-hover:scale-110">
              <Play className="size-6 ml-1" />
            </div>
          </button>
        )}
      </div>
      <p className="mt-2 text-sm text-center text-muted-foreground flex items-center justify-center gap-1">
        <Video className="size-4" />
        {title}
      </p>
    </div>
  );
}
