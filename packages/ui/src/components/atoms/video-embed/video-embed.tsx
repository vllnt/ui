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
  const youtube = type === "youtube";
  if (!youtube && type !== "vimeo") return source;
  const pattern = youtube
    ? /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([^&?]+)/
    : /vimeo\.com\/(\d+)/;
  const id = pattern.exec(source)?.[1];
  return id
    ? `https://${youtube ? "www.youtube.com/embed/" : "player.vimeo.com/video/"}${id}`
    : source;
}

const centerContent = "flex items-center justify-center";
const fillWrapper = "absolute inset-0 size-full";

const players = new Set<HTMLIFrameElement>();
let timer: ReturnType<typeof setInterval> | undefined;
// Undefined accepts a first pointer entry. Null allows the keyboard ring.
let pointer: Element | null | undefined;

function updateFocus(event?: Event) {
  if (event?.type === "pointerdown") {
    pointer = undefined;
    return;
  }
  if (event && "key" in event) {
    if (event.key === "Tab") pointer = null;
    return;
  }

  // A portalled player lives in another document with its own activeElement.
  // The iframe that hosts such a document is not the frame that holds focus.
  const documents = [...players].map((player) => player.ownerDocument);
  const active = documents
    .map((document_) => document_.activeElement)
    .find(
      (element) =>
        element?.tagName === "IFRAME" &&
        !documents.some(
          (document_) => document_.defaultView?.frameElement === element,
        ),
    );
  if (active) {
    // Chromium sends no parent pointerdown, blur, or focus event between
    // cross-origin frames. A direct click can inherit the keyboard ring, and
    // a Tab round trip between frames inside one sample goes unseen.
    if (pointer !== active) pointer = pointer === undefined ? active : null;
    timer ??= setInterval(updateFocus, 150);
  } else {
    clearInterval(timer);
    timer = pointer = undefined;
  }

  players.forEach((player) => {
    player.toggleAttribute(
      "data-kbd",
      player.ownerDocument.activeElement === player && player !== pointer,
    );
  });
}

function listen(view: Window, add: boolean) {
  const on = add ? view.addEventListener : view.removeEventListener;
  on.call(view, "focusin", updateFocus);
  on.call(view, "blur", updateFocus);
  on.call(view, "keydown", updateFocus, true);
  on.call(view, "pointerdown", updateFocus, true);
}

function trackPlayer(player: HTMLIFrameElement | null) {
  const view = player?.ownerDocument.defaultView;
  if (!player || !view) return;
  players.add(player);
  listen(view, true);
  // Tab from the page into a portalled player sends its key to the page window.
  listen(window, true);
  // A host iframe that held focus before its player mounted is now a host.
  updateFocus();
  return () => {
    players.delete(player);
    if (
      view !== window &&
      ![...players].some((other) => other.ownerDocument.defaultView === view)
    ) {
      listen(view, false);
    }
    if (players.size === 0) {
      listen(window, false);
      updateFocus();
    }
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
            className={fillWrapper}
            ref={trackPlayer}
            src={`${getEmbedUrl(src, type)}?autoplay=1`}
            title={title}
          />
        ) : (
          <button
            aria-label={playLabel ?? `Play video: ${title}`}
            className={`${fillWrapper} ${centerContent} group`}
            onClick={() => {
              setIsPlaying(true);
            }}
            type="button"
          >
            {thumbnail ? (
              <img
                alt={title}
                className={`${fillWrapper} object-cover`}
                src={thumbnail}
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-muted to-muted-foreground/20" />
            )}
            <div
              className={`relative z-10 size-16 ${centerContent} rounded-full bg-primary text-primary-foreground shadow-lg transition-transform group-hover:scale-110`}
            >
              <Play className="size-6 ml-1" />
            </div>
          </button>
        )}
      </div>
      <p
        className={`mt-2 text-sm text-center text-muted-foreground ${centerContent} gap-1`}
      >
        <Video className="size-4" />
        {title}
      </p>
    </div>
  );
}
