import {
  type CarouselController,
  createCarouselController,
} from "@ui-sdk/react/carousel";

import {
  areOptionsEqual,
  type CarouselBaseOptions,
  type CarouselOptions,
  type CarouselOptionsHandler,
  mergeOptions,
  optionsHandler,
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
  destroyed: boolean;
  overrides: CarouselOptions;
};

/** What the carousel parts use to reach the api, the controller and the events. */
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
  /** Reports the page count and options in force; a change runs `reInit`. */
  update: (pageCount: null | number, options: CarouselBaseOptions) => void;
};

type CarouselEvents = {
  clear: () => void;
  emit: (api: CarouselApi, event: CarouselEvent) => void;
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

type CarouselCore = {
  config: {
    delivered: WeakSet<(api: CarouselApi) => void>;
    options: CarouselBaseOptions;
    plugins: CarouselPlugin[];
    started: boolean;
  };
  controller: CarouselController;
  events: CarouselEvents;
  nodes: { viewport?: HTMLElement };
  plugins: CarouselPluginSet;
  store: CarouselStore;
  track: {
    count: number;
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
  let snapshot: CarouselSnapshot = { destroyed: false, overrides: {} };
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

function createCore(getApi: () => CarouselApi): CarouselCore {
  return {
    config: {
      delivered: new WeakSet(),
      options: {},
      plugins: [],
      started: false,
    },
    controller: createCarouselController(),
    events: createEvents(),
    nodes: {},
    plugins: createPluginSet(getApi),
    store: createStore(),
    track: { count: 0, inView: [], previous: 0, selected: 0 },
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

function eventsApi(
  { events }: CarouselCore,
  getApi: () => CarouselApi,
): EventsApi {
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
      return getApi();
    },
  };
}

type LifecycleApi = Pick<CarouselApi, "destroy" | "plugins" | "reInit">;

/**
 * `destroy` clears the listeners and the plugins and turns swiping off.
 * `reInit` brings them back, with the options and plugins you pass.
 */
function lifecycleApi(
  { config, controller, events, plugins, store }: CarouselCore,
  getApi: () => CarouselApi,
): LifecycleApi {
  return {
    destroy() {
      if (store.get().destroyed) {
        return;
      }
      events.emit(getApi(), "destroy");
      plugins.destroy();
      events.clear();
      store.set({ destroyed: true });
    },
    plugins: plugins.list,
    reInit(options, next) {
      config.plugins = next ?? config.plugins;
      store.set({
        destroyed: false,
        overrides: mergeOptions(store.get().overrides, options),
      });
      if (options?.startIndex !== undefined) {
        controller.setPage(options.startIndex + 1);
      }
      plugins.sync(config.plugins);
      events.emit(getApi(), "reInit");
    },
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
 * Starts the carousel once: sets up the plugins, runs `init`, then hands the
 * api over. A later call brings the plugins up to date and hands the api to a
 * `setApi` that is new.
 */
function startOf(
  core: CarouselCore,
  api: CarouselApi,
): CarouselApiHandle["start"] {
  const { config, controller, events, plugins, store, track } = core;
  return (list, setApi) => {
    if (store.get().destroyed) {
      return;
    }
    config.plugins = list ?? [];
    plugins.sync(config.plugins);
    if (!config.started) {
      config.started = true;
      track.selected = controller.getPage() - 1;
      track.previous = track.selected;
      events.emit(api, "init");
    }
    if (setApi && !config.delivered.has(setApi)) {
      config.delivered.add(setApi);
      setApi(api);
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

/** No pages means ui-sdk has not measured a slide, which counts as zero. */
function updateOf(
  { config, events, track }: CarouselCore,
  api: CarouselApi,
): CarouselApiHandle["update"] {
  return (pageCount, options) => {
    const count = pageCount ?? 0;
    const changed =
      config.started &&
      (track.count !== count || !areOptionsEqual(config.options, options));
    track.count = count;
    config.options = options;
    if (changed) {
      events.emit(api, "reInit");
    }
  };
}

function handleOf(core: CarouselCore, api: CarouselApi): CarouselApiHandle {
  const { config, controller, events, nodes, plugins, store } = core;
  return {
    api,
    attach(viewport) {
      nodes.viewport = viewport;
    },
    controller,
    deactivate() {
      events.emit(api, "destroy");
      plugins.destroy();
      events.clear();
      config.started = false;
      config.delivered = new WeakSet();
    },
    emit(event) {
      events.emit(api, event);
    },
    getSnapshot: store.get,
    ...trackHandleOf(core, api),
    start: startOf(core, api),
    subscribe: store.subscribe,
    update: updateOf(core, api),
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
