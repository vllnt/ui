import * as React from "react";

import type { CarouselApiHandle } from "./carousel-api";
import type { CarouselWatch } from "./carousel-options";

type Cleanup = () => void;

function nothing(): void {
  return;
}

function listen(
  target: EventTarget,
  type: string,
  listener: (event: Event) => void,
): Cleanup {
  target.addEventListener(type, listener);
  return () => {
    target.removeEventListener(type, listener);
  };
}

function thresholdOf(key: string): number | number[] {
  const [first = 0, ...rest] = key.split(",").map(Number);
  return rest.length === 0 ? first : [first, ...rest];
}

type InViewWatch = { stop: Cleanup; sync: () => void };

function markShown(
  visible: Set<Element>,
  entry: IntersectionObserverEntry,
  needed: number,
): void {
  if (entry.isIntersecting && entry.intersectionRatio >= needed) {
    visible.add(entry.target);
  } else {
    visible.delete(entry.target);
  }
}

function shownIndices(
  handle: CarouselApiHandle,
  visible: Set<Element>,
): number[] {
  return handle.api
    .slideNodes()
    .flatMap((slide, index) => (visible.has(slide) ? [index] : []));
}

function reportInView(
  handle: CarouselApiHandle,
  visible: Set<Element>,
  needed: number,
): IntersectionObserverCallback {
  return (entries) => {
    entries.forEach((entry) => {
      markShown(visible, entry, needed);
    });
    handle.setInView(shownIndices(handle, visible));
  };
}

/** Watches the slides there are now, and reports none in view when none remain. */
function observeSlides(
  handle: CarouselApiHandle,
  observer: IntersectionObserver,
  visible: Set<Element>,
): void {
  visible.clear();
  observer.disconnect();
  const slides = handle.api.slideNodes();
  slides.forEach((slide) => {
    observer.observe(slide);
  });
  if (slides.length === 0) {
    handle.setInView([]);
  }
}

/**
 * Follows which slides show. A slide is in view once the smallest
 * `inViewThreshold` of it shows. `sync` watches the slides there are now.
 */
function watchInView(
  handle: CarouselApiHandle,
  viewport: HTMLElement,
  key: string,
): InViewWatch {
  if (typeof IntersectionObserver === "undefined") {
    return { stop: nothing, sync: nothing };
  }
  const visible = new Set<Element>();
  const needed = Math.min(...[thresholdOf(key)].flat());
  const observer = new IntersectionObserver(
    reportInView(handle, visible, needed),
    { root: viewport, threshold: thresholdOf(key) },
  );
  return {
    stop: () => {
      observer.disconnect();
    },
    sync() {
      observeSlides(handle, observer, visible);
    },
  };
}

function watchPointer(
  handle: CarouselApiHandle,
  viewport: HTMLElement,
): Cleanup {
  const cleanups = [
    listen(viewport, "scroll", () => {
      handle.emit("scroll");
    }),
    listen(viewport, "pointerdown", () => {
      handle.emit("pointerDown");
    }),
    listen(viewport, "pointerup", () => {
      handle.emit("pointerUp");
    }),
    listen(viewport, "pointercancel", () => {
      handle.emit("pointerUp");
    }),
  ];
  return () => {
    cleanups.forEach((cleanup) => {
      cleanup();
    });
  };
}

/** The browser brings a focused slide into view; this reports it. */
function watchFocus(handle: CarouselApiHandle, viewport: HTMLElement): Cleanup {
  return listen(viewport, "focusin", (event) => {
    const { target } = event;
    const inSlide =
      target instanceof Node &&
      handle.api.slideNodes().some((slide) => slide.contains(target));
    if (inSlide) {
      handle.emit("slideFocusStart");
      handle.emit("slideFocus");
    }
  });
}

/** Reports a change of size, and not the first report an observer makes. */
function watchResize(
  handle: CarouselApiHandle,
  viewport: HTMLElement,
): Cleanup {
  if (typeof ResizeObserver === "undefined") {
    return nothing;
  }
  const state = { reported: false };
  const observer = new ResizeObserver(() => {
    if (state.reported) {
      handle.emit("resize");
    }
    state.reported = true;
  });
  observer.observe(viewport);
  return () => {
    observer.disconnect();
  };
}

function watchSlides(handle: CarouselApiHandle, onChange: () => void): Cleanup {
  const state = { slides: handle.api.slideNodes() };
  const observer = new MutationObserver(() => {
    const next = handle.api.slideNodes();
    const same =
      next.length === state.slides.length &&
      next.every((slide, index) => slide === state.slides[index]);
    if (!same) {
      state.slides = next;
      onChange();
      handle.emit("slidesChanged");
    }
  });
  observer.observe(handle.api.containerNode(), { childList: true });
  return () => {
    observer.disconnect();
  };
}

function bindCarousel(
  handle: CarouselApiHandle,
  viewport: HTMLElement,
  watch: CarouselWatch,
): Cleanup {
  handle.attach(viewport);
  const inView = watchInView(handle, viewport, watch.threshold);
  const cleanups = [
    inView.stop,
    watchPointer(handle, viewport),
    ...(watch.focus ? [watchFocus(handle, viewport)] : []),
    ...(watch.resize ? [watchResize(handle, viewport)] : []),
    ...(watch.slides ? [watchSlides(handle, inView.sync)] : []),
  ];
  inView.sync();
  return () => {
    cleanups.forEach((cleanup) => {
      cleanup();
    });
  };
}

/**
 * Hands the viewport to the api and turns what happens in it into events. The
 * content is the one child of the viewport, as `CarouselContent` renders it.
 *
 * @internal Plumbing for `Carousel`, not part of the API.
 */
function useCarouselDom(
  handle: CarouselApiHandle,
  watch: CarouselWatch,
): React.RefObject<HTMLDivElement | null> {
  const viewportRef = React.useRef<HTMLDivElement>(null);
  const { focus, resize, slides, threshold } = watch;
  React.useEffect(() => {
    const viewport = viewportRef.current;
    return viewport
      ? bindCarousel(handle, viewport, { focus, resize, slides, threshold })
      : undefined;
  }, [handle, focus, resize, slides, threshold]);
  return viewportRef;
}

/** A key with a modifier, or one another handler took, is not the carousel's. */
function isPlainKey(event: React.KeyboardEvent<HTMLElement>): boolean {
  return !(
    event.defaultPrevented ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey
  );
}

/**
 * ArrowRight and ArrowLeft page a vertical carousel, as they did in 0.3.0,
 * next to the ArrowUp and ArrowDown ui-sdk handles. Keys that land on the
 * viewport itself count, so a field in a slide keeps its caret keys, and so do
 * keys with no modifier that nothing else took (Alt+ArrowLeft stays "back").
 *
 * @internal Plumbing for `Carousel`, not part of the API.
 */
function useCarouselVerticalKeys(
  handle: CarouselApiHandle,
  vertical: boolean,
): (event: React.KeyboardEvent<HTMLElement>) => void {
  return React.useCallback(
    (event) => {
      if (!vertical || event.target !== event.currentTarget) {
        return;
      }
      if (!isPlainKey(event)) {
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        handle.controller.next();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        handle.controller.previous();
      }
    },
    [handle, vertical],
  );
}

export { useCarouselDom, useCarouselVerticalKeys };
