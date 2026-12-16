import {
  type CarouselController,
  createCarouselController,
} from "@ui-sdk/react/carousel";

import {
  areOptionsEqual,
  type CarouselApplied,
  type CarouselBaseOptions,
  type CarouselOptions,
  type CarouselOptionsHandler,
  mergeOptions,
  optionsHandler,
  resolveOptions,
} from "./carousel-options";

type CarouselEvent =
  | "destroy"
  | "init"
  | "pointerDown"
  | "pointerUp"
  | "reInit"
  | "resize"
  | "scroll"
  | "select"
  | "settle"
  | "slideFocus"
  | "slideFocusStart"
  | "slidesChanged"
  | "slidesInView";

type CarouselListener = (api: CarouselApi, event: CarouselEvent) => void;

/**
 * An Embla plugin, as 0.3.0 took it. `init` gets the api once the carousel is
 * ready and `destroy` runs when the plugin goes. Plugins that call Embla's
 * `internalEngine()` cannot run: ui-sdk has no such engine.
 */
type CarouselPlugin = {
  destroy: () => void;
  init: (api: CarouselApi, optionsHandler: CarouselOptionsHandler) => void;
  name: string;
  options: object;
};

/**
 * Embla's API, backed by ui-sdk's carousel controller, without `internalEngine`.
 * Positions are pages: one per slide, or per group of `slidesToScroll` slides.
 * The `jump` flags change nothing: ui-sdk animates every move, and jumps when
 * the user prefers reduced motion.
 */
type CarouselApi = {
  canScrollNext: () => boolean;
  canScrollPrev: () => boolean;
  containerNode: () => HTMLElement;
  destroy: () => void;
  emit: (event: CarouselEvent) => CarouselApi;
  off: (event: CarouselEvent, listener: CarouselListener) => CarouselApi;
  on: (event: CarouselEvent, listener: CarouselListener) => CarouselApi;
  plugins: () => Record<string, CarouselPlugin>;
  previousScrollSnap: () => number;
  reInit: (options?: CarouselOptions, plugins?: CarouselPlugin[]) => void;
  rootNode: () => HTMLElement;
  scrollNext: (jump?: boolean) => void;
  scrollPrev: (jump?: boolean) => void;
  /** How far the slides have scrolled, from 0 to 1. */
  scrollProgress: () => number;
  /** One progress value per page, evenly spaced from 0 to 1. */
  scrollSnapList: () => number[];
  scrollTo: (index: number, jump?: boolean) => void;
  selectedScrollSnap: () => number;
  slideNodes: () => HTMLElement[];
  slidesInView: () => number[];
  slidesNotInView: () => number[];
};

type CarouselSnapshot = {
  /** What the last `reInit` left in force; none before the first. */
  applied?: CarouselApplied;
  destroyed: boolean;
};

/**
 * What the carousel parts use to reach the api, the controller and the events.
 *
 * @internal Plumbing for `Carousel`, not part of the API.
 */
type CarouselApiHandle = {
  api: CarouselApi;
  attach: (viewport: HTMLElement) => void;
  controller: CarouselController;
  deactivate: () => void;
  emit: (event: CarouselEvent) => void;
  getSnapshot: () => CarouselSnapshot;
  select: (page: number) => void;
  setInView: (indices: number[]) => void;
  start: (
    plugins?: CarouselPlugin[],
    setApi?: (api: CarouselApi) => void,
  ) => void;
  subscribe: (listener: () => void) => () => void;
  /**
   * Reports the page count, the options in force and the `opts` as given; a
   * change of the first two runs `reInit`.
   */
  update: (
    pageCount: null | number,
    options: CarouselBaseOptions,
    given: CarouselOptions,
  ) => void;
};

type CarouselEvents = {
  clear: () => void;
  emit: (api: CarouselApi, event: CarouselEvent) => void;
  listenersOf: (event: CarouselEvent) => CarouselListener[];
  off: (event: CarouselEvent, listener: CarouselListener) => void;
  on: (event: CarouselEvent, listener: CarouselListener) => void;
};

type CarouselStore = {
  get: () => CarouselSnapshot;
  set: (patch: Partial<CarouselSnapshot>) => void;
  subscribe: (listener: () => void) => () => void;
};

type CarouselPluginSet = {
  destroy: () => void;
  list: () => Record<string, CarouselPlugin>;
  sync: (next: CarouselPlugin[]) => void;
};

type CarouselTimers = {
  cancel: () => void;
  later: (event: CarouselEvent) => void;
};

type CarouselCore = {
  config: {
    delivered: WeakSet<(api: CarouselApi) => void>;
    given: CarouselOptions;
    heard: WeakSet<CarouselListener>;
    options: CarouselBaseOptions;
    plugins: CarouselPlugin[];
    ready: boolean;
    started: boolean;
  };
  controller: CarouselController;
  events: CarouselEvents;
  nodes: { viewport?: HTMLElement };
  plugins: CarouselPluginSet;
  store: CarouselStore;
  timers: CarouselTimers;
  track: {
    count?: number;
    inView: number[];
    previous: number;
    selected: number;
  };
};

function createEvents(): CarouselEvents {
  const listeners = new Map<CarouselEvent, Set<CarouselListener>>();
  return {
    clear() {
      listeners.clear();
    },
    emit(api, event) {
      [...(listeners.get(event) ?? [])].forEach((listener) => {
        listener(api, event);
      });
    },
    listenersOf(event) {
      return [...(listeners.get(event) ?? [])];
    },
    off(event, listener) {
      listeners.get(event)?.delete(listener);
    },
    on(event, listener) {
      const set = listeners.get(event) ?? new Set<CarouselListener>();
      listeners.set(event, set.add(listener));
    },
  };
}

function createStore(): CarouselStore {
  const listeners = new Set<() => void>();
  let snapshot: CarouselSnapshot = { destroyed: false };
  return {
    get: () => snapshot,
    set(patch) {
      snapshot = { ...snapshot, ...patch };
      listeners.forEach((listener) => {
        listener();
      });
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/**
 * Keeps the plugins that come back equal, by name and options, and swaps the
 * ones that changed or went, as 0.3.0 did when its plugins array changed.
 */
function createPluginSet(getApi: () => CarouselApi): CarouselPluginSet {
  const active = new Map<string, CarouselPlugin>();
  return {
    destroy() {
      active.forEach((plugin) => {
        plugin.destroy();
      });
      active.clear();
    },
    list: () => Object.fromEntries(active),
    sync(next) {
      active.forEach((plugin, name) => {
        const incoming = next.find((candidate) => candidate.name === name);
        if (!incoming || !areOptionsEqual(incoming.options, plugin.options)) {
          plugin.destroy();
          active.delete(name);
        }
      });
      next
        .filter((plugin) => !active.has(plugin.name))
        .forEach((plugin) => {
          active.set(plugin.name, plugin);
          plugin.init(getApi(), optionsHandler);
        });
    },
  };
}

function scheduleCarouselEvent(
  event: CarouselEvent,
  emit: () => void,
): () => void {
  if (event !== "reInit") {
    const timer = setTimeout(emit, 0);
    return () => {
      clearTimeout(timer);
    };
  }

  // Let the SDK measure the new options before notifying listeners.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const frame = requestAnimationFrame(() => {
    timer = setTimeout(emit, 0);
  });
  return () => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
  };
}

/** A call that arrives before the event runs reschedules it. */
function createTimers(emit: (event: CarouselEvent) => void): CarouselTimers {
  const pending = new Map<CarouselEvent, () => void>();
  return {
    cancel() {
      pending.forEach((cancel) => {
        cancel();
      });
      pending.clear();
    },
    later(event) {
      pending.get(event)?.();
      const cancel = scheduleCarouselEvent(event, () => {
        pending.delete(event);
        emit(event);
      });
      pending.set(event, cancel);
    },
  };
}

/** Marks `init` as run, and the listeners it reaches as having heard it. */
function markInit(
  config: CarouselCore["config"],
  events: CarouselEvents,
): void {
  config.ready = true;
  events.listenersOf("init").forEach((listener) => {
    config.heard.add(listener);
  });
}

function createConfig(): CarouselCore["config"] {
  return {
    delivered: new WeakSet(),
    given: {},
    heard: new WeakSet(),
    options: {},
    plugins: [],
    ready: false,
    started: false,
  };
}

/** An unmeasured carousel has no initial count. A measured one can empty. */
function recordPageCount(
  track: CarouselCore["track"],
  count: null | number,
): void {
  if (count !== null || track.count !== undefined) {
    track.count = count ?? 0;
  }
}

function createCore(getApi: () => CarouselApi): CarouselCore {
  const events = createEvents();
  const config = createConfig();
  const controller = createCarouselController();
  const track: CarouselCore["track"] = {
    inView: [],
    previous: 0,
    selected: 0,
  };
  return {
    config,
    controller,
    events,
    nodes: {},
    plugins: createPluginSet(getApi),
    store: createStore(),
    timers: createTimers((event) => {
      if (event === "init") {
        markInit(config, events);
      } else if (event === "reInit") {
        // The SDK measures before React publishes the new count to the root.
        // Record the geometry listeners can already read through the API.
        recordPageCount(track, controller.getPageCount());
      }
      events.emit(getApi(), event);
    }),
    track,
  };
}

type ScrollingApi = Pick<
  CarouselApi,
  | "canScrollNext"
  | "canScrollPrev"
  | "scrollNext"
  | "scrollPrev"
  | "scrollProgress"
  | "scrollSnapList"
  | "scrollTo"
  | "selectedScrollSnap"
>;

function scrolling({ controller, store }: CarouselCore): ScrollingApi {
  const active = (): boolean => !store.get().destroyed;
  return {
    canScrollNext: () => controller.canNext(),
    canScrollPrev: () => controller.canPrevious(),
    scrollNext() {
      if (active()) {
        controller.next();
      }
    },
    scrollPrev() {
      if (active()) {
        controller.previous();
      }
    },
    scrollProgress: () => controller.getProgress(),
    scrollSnapList() {
      const count = controller.getPageCount() ?? 0;
      return Array.from({ length: count }, (_, index) =>
        count > 1 ? index / (count - 1) : 0,
      );
    },
    scrollTo(index) {
      if (active()) {
        controller.setPage(index + 1);
      }
    },
    selectedScrollSnap: () => controller.getPage() - 1,
  };
}

type NodesApi = Pick<CarouselApi, "containerNode" | "rootNode" | "slideNodes">;

/** The content is the one child of the viewport, as `CarouselContent` renders it. */
function nodesApi({ nodes }: CarouselCore): NodesApi {
  const rootNode = (): HTMLElement => {
    if (!nodes.viewport) {
      throw new Error("The carousel has no CarouselContent yet");
    }
    return nodes.viewport;
  };
  return {
    containerNode() {
      const content = rootNode().firstElementChild;
      if (!(content instanceof HTMLElement)) {
        throw new TypeError("The carousel content is not an element");
      }
      return content;
    },
    rootNode,
    slideNodes: () =>
      [...(nodes.viewport?.firstElementChild?.children ?? [])].filter(
        (child): child is HTMLElement => child instanceof HTMLElement,
      ),
  };
}

type TrackingApi = Pick<
  CarouselApi,
  "previousScrollSnap" | "slidesInView" | "slidesNotInView"
>;

function trackingApi(
  { track }: CarouselCore,
  slideNodes: CarouselApi["slideNodes"],
): TrackingApi {
  return {
    previousScrollSnap: () => track.previous,
    slidesInView: () => [...track.inView],
    slidesNotInView: () => {
      const inView = new Set(track.inView);
      return slideNodes().flatMap((_, index) =>
        inView.has(index) ? [] : [index],
      );
    },
  };
}

type EventsApi = Pick<CarouselApi, "emit" | "off" | "on">;

/**
 * Tells a listener that joined `init` late, once per listener, on a microtask.
 * It skips a listener that left by then or that heard `init` already, so a
 * listener that joins twice, or again after a render, hears it once.
 */
function replayInit(
  { config, events }: CarouselCore,
  getApi: () => CarouselApi,
  listener: CarouselListener,
): void {
  queueMicrotask(() => {
    const waiting = events.listenersOf("init").includes(listener);
    if (waiting && !config.heard.has(listener)) {
      config.heard.add(listener);
      listener(getApi(), "init");
    }
  });
}

/**
 * A listener that joins `init` after it ran hears it once, on a microtask, as
 * long as the carousel lives. An effect that waits for the api to arrive from
 * `setApi` adds its listener a render or two after `init` ran.
 */
function eventsApi(core: CarouselCore, getApi: () => CarouselApi): EventsApi {
  const { config, events } = core;
  return {
    emit(event) {
      events.emit(getApi(), event);
      return getApi();
    },
    off(event, listener) {
      events.off(event, listener);
      return getApi();
    },
    on(event, listener) {
      events.on(event, listener);
      if (event === "init" && config.ready && !config.heard.has(listener)) {
        replayInit(core, getApi, listener);
      }
      return getApi();
    },
  };
}

type LifecycleApi = Pick<CarouselApi, "destroy" | "plugins" | "reInit">;

/**
 * `destroy` clears the listeners and the plugins and turns swiping off.
 * `reInit` brings them back, with the options and plugins you pass, and runs
 * the `reInit` event once the slides lay out again.
 */
function reInitOf({
  config,
  controller,
  plugins,
  store,
  timers,
}: CarouselCore): CarouselApi["reInit"] {
  return (options, next) => {
    config.plugins = next ?? config.plugins;
    store.set({
      applied: {
        given: config.given,
        options: mergeOptions(
          resolveOptions(config.given, store.get().applied),
          options,
        ),
      },
      destroyed: false,
    });
    if (options?.startIndex !== undefined) {
      controller.setPage(options.startIndex + 1);
    }
    plugins.sync(config.plugins);
    timers.later("reInit");
  };
}

function lifecycleApi(
  core: CarouselCore,
  getApi: () => CarouselApi,
): LifecycleApi {
  const { config, events, plugins, store, timers } = core;
  return {
    destroy() {
      if (store.get().destroyed) {
        return;
      }
      config.ready = false;
      config.heard = new WeakSet();
      timers.cancel();
      events.emit(getApi(), "destroy");
      plugins.destroy();
      events.clear();
      store.set({ destroyed: true });
    },
    plugins: plugins.list,
    reInit: reInitOf(core),
  };
}

function buildApi(core: CarouselCore, getApi: () => CarouselApi): CarouselApi {
  const nodes = nodesApi(core);
  return {
    ...scrolling(core),
    ...nodes,
    ...trackingApi(core, nodes.slideNodes),
    ...eventsApi(core, getApi),
    ...lifecycleApi(core, getApi),
  };
}

function sameIndices(first: number[], second: number[]): boolean {
  return (
    first.length === second.length &&
    first.every((index, position) => index === second[position])
  );
}

/**
 * Starts the carousel once: sets up the plugins, hands the api over, and runs
 * `init` on the next task, as Embla did, so a listener `setApi` adds hears it.
 * A later call brings the plugins up to date and hands the api to a `setApi`
 * that is new.
 */
function startOf(
  core: CarouselCore,
  api: CarouselApi,
): CarouselApiHandle["start"] {
  const { config, controller, plugins, store, timers, track } = core;
  return (list, setApi) => {
    if (store.get().destroyed) {
      return;
    }
    config.plugins = list ?? [];
    plugins.sync(config.plugins);
    const first = !config.started;
    if (first) {
      config.started = true;
      // An empty carousel starts at zero pages. Existing slides may still
      // be waiting for their first measurement.
      if (api.slideNodes().length === 0) {
        track.count = 0;
      }
      track.selected = controller.getPage() - 1;
      track.previous = track.selected;
    }
    if (setApi && !config.delivered.has(setApi)) {
      config.delivered.add(setApi);
      setApi(api);
    }
    if (first) {
      timers.later("init");
    }
  };
}

type TrackHandle = Pick<CarouselApiHandle, "select" | "setInView">;

function trackHandleOf(
  { events, track }: CarouselCore,
  api: CarouselApi,
): TrackHandle {
  return {
    select(page) {
      track.previous = track.selected;
      track.selected = page - 1;
      queueMicrotask(() => {
        events.emit(api, "select");
      });
    },
    setInView(indices) {
      if (sameIndices(track.inView, indices)) {
        return;
      }
      track.inView = indices;
      events.emit(api, "slidesInView");
    },
  };
}

/**
 * The first measurement establishes the initial page count. A later change
 * of pages or options shares its `reInit` with the one `api.reInit`
 * asks for, so the event runs once. Once `api.reInit` set options, each change
 * of the `opts` prop folds into them, so the latest call wins and `opts` that
 * go back to an earlier value apply again.
 */
function updateOf({
  config,
  store,
  timers,
  track,
}: CarouselCore): CarouselApiHandle["update"] {
  return (pageCount, options, given) => {
    const changed =
      config.started &&
      ((track.count !== undefined && track.count !== (pageCount ?? 0)) ||
        !areOptionsEqual(config.options, options));
    recordPageCount(track, pageCount);
    config.options = options;
    config.given = given;
    const { applied } = store.get();
    if (applied && !areOptionsEqual(applied.given, given)) {
      store.set({
        applied: { given, options: mergeOptions(applied.options, given) },
      });
    }
    if (changed) {
      timers.later("reInit");
    }
  };
}

function handleOf(core: CarouselCore, api: CarouselApi): CarouselApiHandle {
  const { config, controller, events, nodes, plugins, store, timers } = core;
  return {
    api,
    attach(viewport) {
      nodes.viewport = viewport;
    },
    controller,
    deactivate() {
      timers.cancel();
      events.emit(api, "destroy");
      plugins.destroy();
      events.clear();
      config.ready = false;
      config.started = false;
      config.delivered = new WeakSet();
      config.heard = new WeakSet();
    },
    emit(event) {
      events.emit(api, event);
    },
    getSnapshot: store.get,
    ...trackHandleOf(core, api),
    start: startOf(core, api),
    subscribe: store.subscribe,
    update: updateOf(core),
  };
}

/** Makes the api, its ui-sdk controller and the handle the parts share. */
function createCarouselApi(): CarouselApiHandle {
  const core = createCore(() => api);
  const api: CarouselApi = buildApi(core, () => api);
  return handleOf(core, api);
}

export {
  type CarouselApi,
  type CarouselApiHandle,
  type CarouselEvent,
  type CarouselListener,
  type CarouselPlugin,
  type CarouselSnapshot,
  createCarouselApi,
};
