"use client";

import { useCallback, useState } from "react";

import { Play, Video } from "lucide-react";

import { cn } from "../../../lib/utils";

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

/** Tabbing into the frame blurs its parent window without an iframe focus event. */
function observePlayerKeyboardFocus(
  player: HTMLIFrameElement | null,
  onChange: (focused: boolean) => void,
) {
  if (!player) return;
  const { ownerDocument } = player;
  const view = ownerDocument.defaultView;
  if (!view) return;

  const listeners = new view.AbortController();
  const { signal } = listeners;
  let isTabbing = false;

  function trackTab(event: KeyboardEvent) {
    if (event.key === "Tab") isTabbing = event.type === "keydown";
  }

  function updatePlayerFocus(event: FocusEvent) {
    onChange(
      event.type === "blur" &&
        isTabbing &&
        ownerDocument.activeElement === player,
    );
    isTabbing = false;
  }

  view.addEventListener("keydown", trackTab, { capture: true, signal });
  view.addEventListener("keyup", trackTab, { capture: true, signal });
  view.addEventListener("blur", updatePlayerFocus, { signal });
  view.addEventListener("focus", updatePlayerFocus, { signal });

  return () => {
    listeners.abort();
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
  const [playerHasKeyboardFocus, setPlayerHasKeyboardFocus] = useState(false);
  const playerRef = useCallback(
    (player: HTMLIFrameElement | null) =>
      observePlayerKeyboardFocus(player, setPlayerHasKeyboardFocus),
    [],
  );

  const aspectClass =
    aspectRatio === "16/9"
      ? "aspect-video"
      : aspectRatio === "4/3"
        ? "aspect-[4/3]"
        : "aspect-square";

  return (
    <div className="my-6">
      <div
        className={cn(
          "relative rounded-lg overflow-hidden bg-muted border",
          aspectClass,
          playerHasKeyboardFocus && "outline-none ring-2 ring-ring",
        )}
      >
        {isPlaying ? (
          <iframe
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="absolute inset-0 w-full h-full"
            ref={playerRef}
            src={`${getEmbedUrl(src, type)}?autoplay=1`}
            title={title}
          />
        ) : (
          <button
            aria-label={playLabel ?? `Play video: ${title}`}
            className="absolute inset-0 w-full h-full flex items-center justify-center group"
            onClick={() => {
              setIsPlaying(true);
            }}
            type="button"
          >
            {thumbnail ? (
              <img
                alt={title}
                className="absolute inset-0 w-full h-full object-cover"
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
