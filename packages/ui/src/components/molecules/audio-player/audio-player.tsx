"use client";

import { useEffect, useId, useRef, useState } from "react";

import { Pause, Play } from "lucide-react";
import type { ComponentPropsWithRef, ReactNode } from "react";

import { named } from "../../../lib/named";
import { resolveLabels } from "../../../lib/resolve-labels";
import { cn } from "../../../lib/utils";
import { Button } from "../../atoms/button/button";
import { Slider } from "../../atoms/slider/slider";

export type AudioPlayerLabels = {
  hideTranscript: string;
  loadError: string;
  pause: string;
  play: string;
  playError: string;
  seek: string;
  seekValue: (elapsed: string, duration: string) => string;
  showTranscript: string;
};

export type AudioPlayerProps = Omit<
  ComponentPropsWithRef<"div">,
  "children"
> & {
  /** Overrides the visible and accessible text used by the controls. */
  labels?: Partial<AudioPlayerLabels>;
  /** URL of an audio file the browser can play. */
  src: string;
  /** Optional content displayed in a disclosure below the controls. */
  transcript?: ReactNode;
};

const DEFAULT_LABELS: AudioPlayerLabels = {
  hideTranscript: "Hide transcript",
  loadError: "Audio could not be loaded. Check the audio source.",
  pause: "Pause audio",
  play: "Play audio",
  playError: "Playback could not start. Try playing again.",
  seek: "Seek audio",
  seekValue: (elapsed, duration) => `${elapsed} of ${duration}`,
  showTranscript: "Show transcript",
};

const INITIAL_MEDIA = {
  currentTime: 0,
  duration: 0,
  failed: false,
  playing: false,
};

const MEDIA_EVENTS = [
  "durationchange",
  "ended",
  "error",
  "loadedmetadata",
  "pause",
  "play",
  "seeked",
  "timeupdate",
];

function formatTime(seconds: number) {
  const whole = Math.floor(seconds);
  const minutes = Math.floor(whole / 60);
  const remainder = String(whole % 60).padStart(2, "0");
  if (minutes < 60) return `${minutes}:${remainder}`;
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}:${remainder}`;
}

function readPlayback(audio: HTMLAudioElement) {
  const failed = Boolean(audio.error);
  return {
    currentTime: audio.currentTime,
    duration: Number.isFinite(audio.duration) ? audio.duration : 0,
    failed,
    playing: !audio.paused && !audio.ended && !failed,
  };
}

function useAudioPlayback(source: string) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [media, setMedia] = useState(INITIAL_MEDIA);
  const [playFailed, setPlayFailed] = useState(false);

  useEffect(() => {
    const audio = new Audio();
    const sync = () => {
      setMedia(readPlayback(audio));
    };
    audioRef.current = audio;
    audio.preload = "metadata";
    MEDIA_EVENTS.forEach((event) => {
      audio.addEventListener(event, sync);
    });
    audio.src = source;

    return () => {
      audioRef.current = null;
      MEDIA_EVENTS.forEach((event) => {
        audio.removeEventListener(event, sync);
      });
      if (!audio.paused) audio.pause();
      audio.removeAttribute("src");
      audio.load();
    };
  }, [source]);

  function onTogglePlayback() {
    const audio = audioRef.current;
    if (!audio) return;
    if (!audio.paused) {
      audio.pause();
      return;
    }

    setPlayFailed(false);
    void audio.play().catch((error: unknown) => {
      if (audio !== audioRef.current) return;
      if (error instanceof DOMException && error.name === "AbortError") return;
      setPlayFailed(true);
    });
  }

  function onSeek([time]: number[]) {
    const audio = audioRef.current;
    if (!audio || time === undefined || media.duration <= 0) return;
    audio.currentTime = Math.min(time, media.duration);
    setMedia(readPlayback(audio));
  }

  return { media, onSeek, onTogglePlayback, playFailed };
}

function AudioControls({
  labels,
  src,
}: {
  labels: AudioPlayerLabels;
  src: string;
}) {
  const { media, onSeek, onTogglePlayback, playFailed } = useAudioPlayback(src);
  const { currentTime, duration, failed, playing } = media;
  const max = Math.ceil(duration) || 1;
  const elapsed = duration > 0 ? Math.min(currentTime, duration) : currentTime;
  const position =
    duration > 0 && elapsed === duration ? max : Math.min(elapsed, max);
  const durationText = duration > 0 ? formatTime(duration) : "--:--";
  const errorMessage = failed
    ? labels.loadError
    : playFailed
      ? labels.playError
      : null;

  function formatSeek(value: number) {
    return labels.seekValue(
      formatTime(Math.min(value, duration)),
      durationText,
    );
  }

  return (
    <>
      <div className="flex items-center gap-x-8">
        <Button
          aria-label={playing ? labels.pause : labels.play}
          className="shrink-0 motion-reduce:transition-none"
          disabled={failed}
          onClick={onTogglePlayback}
          size="icon-lg"
          type="button"
        >
          {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
        </Button>
        <div className="min-w-0 flex-1">
          <Slider
            aria-label={labels.seek}
            controlClassName="min-h-11"
            disabled={failed || duration <= 0}
            format={formatSeek}
            max={max}
            onValueChange={onSeek}
            thumbClassName="motion-reduce:transition-none"
            value={[position]}
          />
          <div
            aria-hidden="true"
            className="flex justify-between gap-x-2 text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)] tabular-nums text-muted-foreground"
          >
            <span>{formatTime(elapsed)}</span>
            <span>{durationText}</span>
          </div>
        </div>
      </div>
      <div role="alert">
        {errorMessage ? <p className="mt-2 text-sm">{errorMessage}</p> : null}
      </div>
    </>
  );
}

/** Plays audio from a URL with a keyboard-accessible seek control and optional transcript. */
export const AudioPlayer = /* @__PURE__ */ named(
  "AudioPlayer",
  ({ className, labels, ref, src, transcript, ...props }: AudioPlayerProps) => {
    const transcriptId = useId();
    const [transcriptOpen, setTranscriptOpen] = useState(false);
    const text = resolveLabels(DEFAULT_LABELS, labels);

    return (
      <div
        className={cn(
          "rounded-xl border border-border bg-card p-4 text-card-foreground",
          className,
        )}
        data-slot="audio-player"
        ref={ref}
        {...props}
      >
        <AudioControls key={src} labels={text} src={src} />
        {transcript ? (
          <div className="mt-4">
            <Button
              aria-controls={transcriptId}
              aria-expanded={transcriptOpen}
              className="motion-reduce:transition-none"
              onClick={() => {
                setTranscriptOpen(!transcriptOpen);
              }}
              size="sm"
              type="button"
              variant="ghost"
            >
              {transcriptOpen ? text.hideTranscript : text.showTranscript}
            </Button>
            <div
              className="mt-2 text-sm"
              hidden={!transcriptOpen}
              id={transcriptId}
            >
              {transcript}
            </div>
          </div>
        ) : null}
      </div>
    );
  },
);
