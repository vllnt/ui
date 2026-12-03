"use client";

import { useCallback, useEffect, useState } from "react";

import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "./carousel";
import type { CarouselApi, CarouselEvent } from "./carousel-api";
import type { CarouselOptions } from "./carousel-options";

const EVENTS: CarouselEvent[] = [
  "destroy",
  "init",
  "pointerDown",
  "pointerUp",
  "reInit",
  "resize",
  "scroll",
  "select",
  "settle",
  "slideFocus",
  "slideFocusStart",
  "slidesChanged",
  "slidesInView",
];

type CarouselState = {
  canPrevious: boolean;
  inView: number[];
  previous: number;
  progress: number;
  selected: number;
  snaps: number;
};

function stateOf(api: CarouselApi): CarouselState {
  return {
    canPrevious: api.canScrollPrev(),
    inView: api.slidesInView(),
    previous: api.previousScrollSnap(),
    progress: Number(api.scrollProgress().toFixed(2)),
    selected: api.selectedScrollSnap(),
    snaps: api.scrollSnapList().length,
  };
}

type CarouselRestorePreviewProps = {
  count?: number;
  opts?: CarouselOptions;
  orientation?: "horizontal" | "vertical";
};

function listenTo(
  api: CarouselApi,
  listener: (source: CarouselApi, event: CarouselEvent) => void,
): () => void {
  api.on("init", listener);
  api.on("reInit", listener);
  return () => {
    api.off("init", listener);
    api.off("reInit", listener);
  };
}

/**
 * The usual React consumer: `setApi` keeps the api in state, and an effect that
 * waits for it listens to `init` and `reInit`. The log holds each event with
 * the page count at that moment, and the button asks for two slides a page.
 */
export function CarouselEffectPreview() {
  const [api, setApi] = useState<CarouselApi>();
  const [log, setLog] = useState<string[]>([]);

  useEffect(
    () =>
      api
        ? listenTo(api, (source, event) => {
            setLog((current) => [
              ...current,
              `${event}:${source.scrollSnapList().length}`,
            ]);
          })
        : undefined,
    [api],
  );

  const handleGroup = (): void => {
    api?.reInit({ slidesToScroll: 2 });
  };

  return (
    <div className="mx-12 w-64">
      <Carousel aria-label="Release stages" setApi={setApi}>
        <CarouselContent>
          {Array.from({ length: 5 }, (_, index) => (
            <CarouselItem className="basis-1/2" key={index}>
              <div className="flex h-32 items-center justify-center rounded-lg border bg-card text-2xl font-semibold">
                {index + 1}
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious />
        <CarouselNext />
      </Carousel>
      <button onClick={handleGroup} type="button">
        Group by two
      </button>
      <output data-testid="log">{log.join("|")}</output>
    </div>
  );
}

/**
 * A carousel of half-width slides, wired the way a consumer wires `setApi`:
 * `setApi` listens to every event (`init` comes on the task after it, so the
 * log has it). The page shows the api's answers and the events it heard,
 * because Playwright CT passes props as plain data.
 */
export function CarouselRestorePreview({
  count = 5,
  opts,
  orientation = "horizontal",
}: CarouselRestorePreviewProps) {
  const [state, setState] = useState<CarouselState>();
  const [log, setLog] = useState<string[]>([]);

  const handleApi = useCallback((api: CarouselApi): void => {
    const listen = (source: CarouselApi, event: CarouselEvent): void => {
      setState(stateOf(source));
      setLog((current) =>
        current.at(-1) === event ? current : [...current, event],
      );
    };
    setState(stateOf(api));
    EVENTS.forEach((event) => {
      api.on(event, listen);
    });
  }, []);

  const vertical = orientation === "vertical";
  return (
    <div className={vertical ? "mx-12 my-8 w-64" : "mx-12 w-64"}>
      <Carousel
        aria-label="Release stages"
        opts={opts}
        orientation={orientation}
        setApi={handleApi}
      >
        <CarouselContent className={vertical ? "h-[160px]" : undefined}>
          {Array.from({ length: count }, (_, index) => (
            <CarouselItem
              className={vertical ? undefined : "basis-1/2"}
              key={index}
            >
              <div className="flex h-32 items-center justify-center rounded-lg border bg-card text-2xl font-semibold">
                {index + 1}
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious />
        <CarouselNext />
      </Carousel>
      <output data-testid="state">{state ? JSON.stringify(state) : ""}</output>
      <output data-testid="log">{log.join("|")}</output>
    </div>
  );
}
