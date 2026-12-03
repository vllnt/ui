import * as React from "react";

/**
 * The Embla options a 0.3.0 carousel took, as far as ui-sdk can run them.
 * `axis`, `containScroll`, `direction`, `dragThreshold` and `duration` are
 * accepted and have no effect: the orientation prop sets the axis, the browser
 * follows CSS `dir`, and ui-sdk times its own motion.
 */
type CarouselBaseOptions = {
  /** `false` turns swiping and dragging off; the buttons and keys still work. */
  active?: boolean;
  align?: "center" | "end" | "start";
  axis?: "x" | "y";
  containScroll?: "keepSnaps" | "trimSnaps" | false;
  direction?: "ltr" | "rtl";
  dragFree?: boolean;
  dragThreshold?: number;
  duration?: number;
  /** How much of a slide has to show for it to count as in view. */
  inViewThreshold?: number | number[];
  loop?: boolean;
  skipSnaps?: boolean;
  /** Slides per page: the count one step moves. */
  slidesToScroll?: "auto" | number;
  /** The slide the carousel starts on, from 0. */
  startIndex?: number;
  /** `false` turns swiping and dragging off; the buttons and keys still work. */
  watchDrag?: boolean;
  /** `false` stops the `slideFocusStart` and `slideFocus` events. */
  watchFocus?: boolean;
  /** `false` stops the `resize` event. */
  watchResize?: boolean;
  /** `false` stops the `slidesChanged` event and watching new slides. */
  watchSlides?: boolean;
};

type CarouselOptions = CarouselBaseOptions & {
  /** Options that apply while their media query matches. */
  breakpoints?: Record<string, CarouselBaseOptions>;
};

/** What a plugin gets in `init` to read and combine options. */
type CarouselOptionsHandler = {
  mergeOptions: <TOptions extends object>(
    base: TOptions,
    extra?: Partial<TOptions>,
  ) => TOptions;
  optionsAtMedia: (options: CarouselOptions) => CarouselBaseOptions;
  optionsMediaQueries: (optionsList: CarouselOptions[]) => MediaQueryList[];
};

/**
 * What the DOM binding watches, kept to values that compare by `===`.
 *
 * @internal Plumbing for `Carousel`, not part of the API.
 */
type CarouselWatch = {
  focus: boolean;
  resize: boolean;
  slides: boolean;
  threshold: string;
};

/**
 * What `reInit` left in force, next to the `opts` it saw at the time. `opts`
 * that differ now came later, so they win for the options they set.
 */
type CarouselApplied = {
  given: CarouselOptions;
  options: CarouselOptions;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function breakpointsOf(options?: object): Record<string, unknown> {
  const breakpoints =
    options && "breakpoints" in options ? options.breakpoints : undefined;
  return isRecord(breakpoints) ? breakpoints : {};
}

/** The breakpoints of both, merged query by query, as Embla merged them. */
function mergedBreakpoints(
  base: object,
  extra?: object,
): { breakpoints?: Record<string, unknown> } {
  const first = breakpointsOf(base);
  const second = breakpointsOf(extra);
  const queries = new Set([...Object.keys(first), ...Object.keys(second)]);
  return queries.size === 0
    ? {}
    : {
        breakpoints: Object.fromEntries(
          [...queries].map((query) => [
            query,
            Object.assign({}, first[query], second[query]),
          ]),
        ),
      };
}

/** `extra` wins option by option, and `breakpoints` merge query by query. */
function mergeOptions<TOptions extends object>(
  base: TOptions,
  extra?: Partial<TOptions>,
): TOptions {
  return Object.assign({}, base, extra, mergedBreakpoints(base, extra));
}

/** Compares options by value: arrays and plain objects deeply, the rest by identity. */
function areOptionsEqual(first: unknown, second: unknown): boolean {
  if (Array.isArray(first) && Array.isArray(second)) {
    return (
      first.length === second.length &&
      first.every((item, index) => areOptionsEqual(item, second[index]))
    );
  }
  if (isRecord(first) && isRecord(second)) {
    const keys = Object.keys(first);
    return (
      keys.length === Object.keys(second).length &&
      keys.every((key) => areOptionsEqual(first[key], second[key]))
    );
  }
  return Object.is(first, second);
}

function noop(): void {
  return;
}

function matchingQueries(queries: string[]): string[] {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return [];
  }
  return queries.filter((query) => window.matchMedia(query).matches);
}

function applyBreakpoints(
  options: CarouselOptions,
  matching: string[],
): CarouselBaseOptions {
  const { breakpoints = {}, ...base } = options;
  return matching.reduce<CarouselBaseOptions>(
    (merged, query) => mergeOptions(merged, breakpoints[query]),
    base,
  );
}

const optionsHandler: CarouselOptionsHandler = {
  mergeOptions,
  optionsAtMedia: (options) =>
    applyBreakpoints(
      options,
      matchingQueries(Object.keys(options.breakpoints ?? {})),
    ),
  optionsMediaQueries: (optionsList) =>
    optionsList
      .flatMap((options) => Object.keys(options.breakpoints ?? {}))
      .map((query) => window.matchMedia(query)),
};

function watchQueries(queries: string[], onChange: () => void): () => void {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return noop;
  }
  const lists = queries.map((query) => window.matchMedia(query));
  lists.forEach((list) => {
    list.addEventListener("change", onChange);
  });
  return () => {
    lists.forEach((list) => {
      list.removeEventListener("change", onChange);
    });
  };
}

/**
 * The queries of `breakpoints` that match, kept up to date: the component
 * renders again when one starts or stops matching. The server matches none.
 */
function useMatchingQueries(
  breakpoints: CarouselOptions["breakpoints"],
): string[] {
  const key = Object.keys(breakpoints ?? {}).join("\n");
  const subscribe = React.useCallback(
    (onChange: () => void) =>
      watchQueries(key === "" ? [] : key.split("\n"), onChange),
    [key],
  );
  const matching = React.useSyncExternalStore(
    subscribe,
    () => matchingQueries(key === "" ? [] : key.split("\n")).join("\n"),
    () => "",
  );
  return matching === "" ? [] : matching.split("\n");
}

/**
 * The options before the breakpoints: the `opts` prop as `reInit` left it. The
 * prop wins when it has changed since the `reInit`, and what `reInit` set for
 * other options stays, as when Embla's React wrapper called `reInit(opts)`.
 */
function resolveOptions(
  given: CarouselOptions | undefined,
  applied?: CarouselApplied,
): CarouselOptions {
  const current = given ?? {};
  if (!applied) {
    return current;
  }
  return areOptionsEqual(current, applied.given)
    ? applied.options
    : mergeOptions(applied.options, current);
}

/**
 * The options in force: the `opts` prop and what `reInit` passed, whichever
 * came last, then the breakpoints that match right now.
 *
 * @internal Plumbing for `Carousel`, not part of the API.
 */
function useCarouselOptions(
  options: CarouselOptions | undefined,
  applied?: CarouselApplied,
): CarouselBaseOptions {
  const merged = resolveOptions(options, applied);
  const matching = useMatchingQueries(merged.breakpoints);
  return applyBreakpoints(merged, matching);
}

/** The ui-sdk carousel props that the options map to. */
type CarouselPrimitiveOptions = {
  align?: CarouselBaseOptions["align"];
  defaultPage?: number;
  drag?: boolean;
  dragFree?: boolean;
  loop?: boolean;
  skipSnaps?: boolean;
  slidesPerPage?: CarouselBaseOptions["slidesToScroll"];
};

/**
 * @internal Plumbing for `Carousel`, not part of the API.
 */
function carouselPrimitiveOptions(
  options: CarouselBaseOptions,
  destroyed: boolean,
): CarouselPrimitiveOptions {
  const swiping = !destroyed && options.active !== false;
  return {
    align: options.align,
    defaultPage:
      options.startIndex === undefined ? undefined : options.startIndex + 1,
    drag: swiping ? options.watchDrag : false,
    dragFree: options.dragFree,
    loop: options.loop,
    skipSnaps: options.skipSnaps,
    slidesPerPage: options.slidesToScroll,
  };
}

/**
 * @internal Plumbing for `Carousel`, not part of the API.
 */
function carouselWatch(options: CarouselBaseOptions): CarouselWatch {
  return {
    focus: options.watchFocus !== false,
    resize: options.watchResize !== false,
    slides: options.watchSlides !== false,
    threshold: [options.inViewThreshold ?? 0].flat().join(","),
  };
}

export {
  areOptionsEqual,
  type CarouselApplied,
  type CarouselBaseOptions,
  type CarouselOptions,
  type CarouselOptionsHandler,
  carouselPrimitiveOptions,
  type CarouselWatch,
  carouselWatch,
  mergeOptions,
  optionsHandler,
  resolveOptions,
  useCarouselOptions,
};
