"use client";

import { act, render, type RenderResult } from "@testing-library/react";
import { type Mock, vi } from "vitest";

import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "../carousel";
import type { CarouselApi, CarouselPlugin } from "../carousel-api";

export const SLIDE_WIDTH = 100;

/**
 * jsdom has no layout. ui-sdk reads offsets, client and scroll sizes, so this
 * gives the viewport and its slides a 100px grid on both axes.
 */
export function mockLayout(slideCount: number): () => void {
  const spies = [
    vi
      .spyOn(HTMLElement.prototype, "offsetLeft", "get")
      .mockImplementation(function offsetLeftOf(this: HTMLElement) {
        return Number(this.dataset.left ?? 0);
      }),
    vi
      .spyOn(HTMLElement.prototype, "offsetTop", "get")
      .mockImplementation(function offsetTopOf(this: HTMLElement) {
        return Number(this.dataset.top ?? 0);
      }),
    vi
      .spyOn(HTMLElement.prototype, "clientWidth", "get")
      .mockReturnValue(SLIDE_WIDTH),
    vi
      .spyOn(HTMLElement.prototype, "clientHeight", "get")
      .mockReturnValue(SLIDE_WIDTH),
    vi
      .spyOn(HTMLElement.prototype, "scrollWidth", "get")
      .mockReturnValue(slideCount * SLIDE_WIDTH),
    vi
      .spyOn(HTMLElement.prototype, "scrollHeight", "get")
      .mockReturnValue(slideCount * SLIDE_WIDTH),
  ];
  return () => {
    spies.forEach((spy) => {
      spy.mockRestore();
    });
  };
}

function slotOf(slot: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
  if (!element) {
    throw new Error(`${slot} not found`);
  }
  return element;
}

export function viewportOf(): HTMLElement {
  return slotOf("carousel-viewport");
}

export function contentOf(): HTMLElement {
  return slotOf("carousel-content");
}

export function slidesOf(): HTMLElement[] {
  return [...contentOf().children].filter(
    (child): child is HTMLElement => child instanceof HTMLElement,
  );
}

export function slideAt(index: number): HTMLElement {
  const slide = slidesOf()[index];
  if (!slide) {
    throw new Error(`slide ${index} not found`);
  }
  return slide;
}

export function Slides({ count = 4 }: { count?: number }) {
  return Array.from({ length: count }, (_, index) => (
    <CarouselItem
      data-left={index * SLIDE_WIDTH}
      data-top={index * SLIDE_WIDTH}
      key={index}
      style={{ height: SLIDE_WIDTH, width: SLIDE_WIDTH }}
    >
      Slide {index + 1}
    </CarouselItem>
  ));
}

export function Example({
  count = 4,
  ...props
}: Omit<React.ComponentProps<typeof Carousel>, "children"> & {
  count?: number;
}) {
  return (
    <Carousel aria-label="Release stages" {...props}>
      <CarouselContent>
        <Slides count={count} />
      </CarouselContent>
      <CarouselPrevious />
      <CarouselNext />
    </Carousel>
  );
}

/**
 * Waits, lets React run what the wait queued, then waits one more task for
 * the timers that work started (`init` and `reInit` run on a later task).
 */
export async function pause(milliseconds = 50): Promise<void> {
  const wait = async (time: number): Promise<void> => {
    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, time);
      });
    });
  };
  await wait(milliseconds);
  await wait(0);
}

export function apiOf(handle: { current?: CarouselApi }): CarouselApi {
  if (!handle.current) {
    throw new Error("setApi was not called");
  }
  return handle.current;
}

/** Runs a change, then lets the microtask that reports it go. */
export async function step(run: () => void): Promise<void> {
  act(run);
  await act(async () => {
    await Promise.resolve();
  });
}

export function makePlugin(
  name = "probe",
  options: Record<string, unknown> = {},
): CarouselPlugin & {
  destroy: Mock<CarouselPlugin["destroy"]>;
  init: Mock<CarouselPlugin["init"]>;
} {
  return {
    destroy: vi.fn<CarouselPlugin["destroy"]>(),
    init: vi.fn<CarouselPlugin["init"]>(),
    name,
    options,
  };
}

export async function renderMeasured(
  properties: React.ComponentProps<typeof Example> = {},
): Promise<RenderResult & { api: { current?: CarouselApi } }> {
  const api: { current?: CarouselApi } = {};
  const view = render(
    <Example
      setApi={(next) => {
        api.current = next;
      }}
      {...properties}
    />,
  );
  await pause();
  return { api, ...view };
}

/** An IntersectionObserver that reports what a test tells it to. */
export class FakeIntersectionObserver {
  static instances: FakeIntersectionObserver[] = [];

  readonly observed = new Set<Element>();

  constructor(
    readonly callback: IntersectionObserverCallback,
    readonly options?: IntersectionObserverInit,
  ) {
    FakeIntersectionObserver.instances.push(this);
  }

  disconnect(): void {
    this.observed.clear();
  }

  observe(target: Element): void {
    this.observed.add(target);
  }

  /** Reports the visible share of each slide, by slide index. */
  report(ratios: Record<number, number>): void {
    const slides = slidesOf();
    const entries = Object.entries(ratios).map(([index, ratio]) => ({
      intersectionRatio: ratio,
      isIntersecting: ratio > 0,
      target: slides[Number(index)],
    }));
    this.callback(
      entries as unknown as IntersectionObserverEntry[],
      this as unknown as IntersectionObserver,
    );
  }

  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }

  unobserve(target: Element): void {
    this.observed.delete(target);
  }
}

/** A ResizeObserver that, like a browser's, reports once when it starts. */
export class FakeResizeObserver {
  static instances: FakeResizeObserver[] = [];

  readonly observed = new Set<Element>();

  private started = false;

  constructor(readonly callback: ResizeObserverCallback) {
    FakeResizeObserver.instances.push(this);
  }

  disconnect(): void {
    this.observed.clear();
  }

  observe(target: Element): void {
    this.observed.add(target);
    if (this.started) {
      return;
    }
    this.started = true;
    queueMicrotask(() => {
      this.resize();
    });
  }

  /** Reports a size change of everything it watches. */
  resize(): void {
    const entries = [...this.observed].map((target) => ({ target }));
    this.callback(entries as unknown as ResizeObserverEntry[], this);
  }

  unobserve(target: Element): void {
    this.observed.delete(target);
  }
}

/** A MutationObserver that records what it watches and reports nothing. */
export class FakeMutationObserver {
  static instances: FakeMutationObserver[] = [];

  readonly observed = new Set<Node>();

  constructor(readonly callback: MutationCallback) {
    FakeMutationObserver.instances.push(this);
  }

  disconnect(): void {
    this.observed.clear();
  }

  observe(target: Node): void {
    this.observed.add(target);
  }

  takeRecords(): MutationRecord[] {
    return [];
  }
}

export function observersOf<T extends { observed: Set<Element> }>(
  instances: T[],
  target: Element,
): T[] {
  return instances.filter((instance) => instance.observed.has(target));
}

type MediaListener = () => void;

/**
 * Stands in for `matchMedia`: `matching` holds the queries that match, and
 * `change` flips one and tells the listeners.
 */
export function stubMatchMedia(matching: Set<string>) {
  const listeners = new Map<string, Set<MediaListener>>();
  vi.stubGlobal(
    "matchMedia",
    (query: string): Partial<MediaQueryList> => ({
      addEventListener: (_type: string, listener: unknown) => {
        const set = listeners.get(query) ?? new Set<MediaListener>();
        set.add(listener as MediaListener);
        listeners.set(query, set);
      },
      get matches() {
        return matching.has(query);
      },
      media: query,
      removeEventListener: (_type: string, listener: unknown) => {
        listeners.get(query)?.delete(listener as MediaListener);
      },
    }),
  );
  return {
    change(query: string, matches: boolean): void {
      if (matches) {
        matching.add(query);
      } else {
        matching.delete(query);
      }
      act(() => {
        listeners.get(query)?.forEach((listener) => {
          listener();
        });
      });
    },
  };
}
