"use client";

import { useEffect, useId, useRef, useState } from "react";

import { Pause, Play } from "lucide-react";
import type { ComponentPropsWithRef, ReactNode } from "react";

import { HIT_AREA } from "../../../lib/hit-area";
import { named } from "../../../lib/named";
import { resolveLabels } from "../../../lib/resolve-labels";
import { cn } from "../../../lib/utils";
import { Button } from "../../atoms/button/button";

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

const BODY_SMALL =
  "text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]";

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

  function onSeek(time: number) {
    const audio = audioRef.current;
    if (!audio || media.duration <= 0) return;
    audio.currentTime = Math.min(time, media.duration);
    setMedia(readPlayback(audio));
  }

  return { media, onSeek, onTogglePlayback, playFailed };
}

function AudioSeek({
  currentTime,
  disabled,
  duration,
  labels,
  onSeek,
}: {
  currentTime: number;
  disabled: boolean;
  duration: number;
  labels: AudioPlayerLabels;
  onSeek: (time: number) => void;
}) {
  const max = Math.ceil(duration) || 1;
  const elapsed = duration > 0 ? Math.min(currentTime, duration) : currentTime;
  const position =
    duration > 0 && elapsed === duration
      ? max
      : Math.floor(Math.min(elapsed, max));
  const durationText = duration > 0 ? formatTime(duration) : "--:--";

  return (
    <div className="min-w-[var(--target-min,var(--size-target-pointer))] flex-1">
      <div className="relative has-[:disabled]:opacity-50">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 overflow-hidden rounded-full bg-secondary forced-colors:border forced-colors:border-[color:ButtonText]"
        >
          <div
            className="h-full bg-primary forced-colors:bg-[color:Highlight] forced-colors:[forced-color-adjust:none]"
            style={{ width: `${(100 * position) / max}%` }}
          />
        </div>
        <input
          aria-label={labels.seek}
          aria-valuenow={position}
          aria-valuetext={labels.seekValue(
            formatTime(Math.min(position, duration)),
            durationText,
          )}
          className={cn(
            HIT_AREA,
            "block min-h-[max(var(--size-target-touch),var(--target-min,var(--size-target-pointer)))] w-full cursor-pointer appearance-none rounded-md bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-default forced-colors:focus-visible:outline-[color:Highlight]",
            "[&::-webkit-slider-thumb]:box-border [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-solid [&::-webkit-slider-thumb]:border-primary [&::-webkit-slider-thumb]:bg-background forced-colors:[&::-webkit-slider-thumb]:border-[color:ButtonText]",
            "[&::-moz-range-thumb]:box-border [&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-solid [&::-moz-range-thumb]:border-primary [&::-moz-range-thumb]:bg-background forced-colors:[&::-moz-range-thumb]:border-[color:ButtonText]",
          )}
          disabled={disabled || duration <= 0}
          max={max}
          min={0}
          onChange={(event) => {
            onSeek(event.currentTarget.valueAsNumber);
          }}
          step={1}
          type="range"
          value={position}
        />
      </div>
      <div
        aria-hidden="true"
        className="flex justify-between gap-x-2 text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)] tabular-nums text-muted-foreground"
      >
        <span>{formatTime(elapsed)}</span>
        <span>{durationText}</span>
      </div>
    </div>
  );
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
  const errorMessage = failed
    ? labels.loadError
    : playFailed
      ? labels.playError
      : null;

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
        <AudioSeek
          currentTime={currentTime}
          disabled={failed}
          duration={duration}
          labels={labels}
          onSeek={onSeek}
        />
      </div>
      <div role="alert">
        {errorMessage ? (
          <p className={cn("mt-2", BODY_SMALL)}>{errorMessage}</p>
        ) : null}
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
              className={cn("mt-2", BODY_SMALL)}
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
