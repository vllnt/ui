import { Activity, StrictMode, useEffect } from "react";

import { fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  apiOf,
  Example,
  FakeIntersectionObserver,
  FakeMutationObserver,
  FakeResizeObserver,
  makePlugin,
  mockLayout,
  pause,
  renderMeasured,
  step,
  stubMatchMedia,
  viewportOf,
} from "./__tests__/carousel-harness";
import type { CarouselApi } from "./carousel-api";
import { type CarouselOptions, optionsHandler } from "./carousel-options";

let restoreLayout: () => void;

beforeEach(() => {
  restoreLayout = mockLayout(4);
  FakeIntersectionObserver.instances = [];
  FakeMutationObserver.instances = [];
  FakeResizeObserver.instances = [];
});

afterEach(() => {
  restoreLayout();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function stubObservers(): void {
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
  vi.stubGlobal("MutationObserver", FakeMutationObserver);
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
}

function watching(): number {
  return [
    ...FakeIntersectionObserver.instances,
    ...FakeMutationObserver.instances,
    ...FakeResizeObserver.instances,
  ].filter((observer) => observer.observed.size > 0).length;
}

type SpiedListeners = {
  mock: { calls: unknown[][]; contexts: unknown[] };
};

/** The type and function of each listener the spy saw on one node. */
function listenersOn(spy: SpiedListeners, node: Node): unknown[][] {
  return spy.mock.calls
    .filter((_, index) => spy.mock.contexts[index] === node)
    .map(([type, listener]) => [type, listener]);
}

type SubscriberProps = {
  api: CarouselApi;
  handler: Parameters<CarouselApi["on"]>[1];
  version?: number;
};

/** The usual consumer: an effect that waits for the api and listens to `init`. */
function Subscriber({ api, handler, version = 0 }: SubscriberProps) {
  useEffect(() => {
    api.on("init", handler);
    return () => {
      api.off("init", handler);
    };
  }, [api, handler, version]);
  return <span data-version={version} />;
}

describe("init", () => {
  it("reaches a listener that setApi adds", async () => {
    const onInit = vi.fn();
    render(
      <Example
        setApi={(api) => {
          api.on("init", onInit);
        }}
      />,
    );
    await pause();
    expect(onInit).toHaveBeenCalledTimes(1);
  });

  it("runs after setApi, and a plugin still sets up before both", async () => {
    const order: string[] = [];
    const plugin = makePlugin();
    plugin.init.mockImplementation((pluginApi: CarouselApi) => {
      order.push("plugin");
      pluginApi.on("init", () => {
        order.push("init");
      });
    });
    render(
      <Example
        plugins={[plugin]}
        setApi={() => {
          order.push("setApi");
        }}
      />,
    );
    await pause();
    expect(order).toEqual(["plugin", "setApi", "init"]);
  });

  it("reaches a listener that joins after it ran, once", async () => {
    const { api } = await renderMeasured();
    const onInit = vi.fn();
    apiOf(api).on("init", onInit);
    await step(vi.fn());
    await step(vi.fn());
    expect(onInit).toHaveBeenCalledTimes(1);
  });

  it("reaches a listener that joins twice just once", async () => {
    const { api } = await renderMeasured();
    const onInit = vi.fn();
    apiOf(api).on("init", onInit).on("init", onInit);
    await step(vi.fn());
    expect(onInit).toHaveBeenCalledTimes(1);
  });

  it("reaches a listener that joins, leaves and joins again just once", async () => {
    const { api } = await renderMeasured();
    const onInit = vi.fn();
    apiOf(api).on("init", onInit).off("init", onInit).on("init", onInit);
    await step(vi.fn());
    expect(onInit).toHaveBeenCalledTimes(1);
  });

  it("reaches an effect that StrictMode subscribes twice just once", async () => {
    const { api } = await renderMeasured();
    const onInit = vi.fn();
    render(
      <StrictMode>
        <Subscriber api={apiOf(api)} handler={onInit} />
      </StrictMode>,
    );
    await step(vi.fn());
    expect(onInit).toHaveBeenCalledTimes(1);
  });

  it("does not replay to an effect that subscribes again after a render", async () => {
    const { api } = await renderMeasured();
    const onInit = vi.fn();
    const view = render(
      <Subscriber api={apiOf(api)} handler={onInit} version={1} />,
    );
    await step(vi.fn());
    view.rerender(<Subscriber api={apiOf(api)} handler={onInit} version={2} />);
    await step(vi.fn());
    expect(onInit).toHaveBeenCalledTimes(1);
  });

  it("does not replay to a listener that heard the real init and comes back", async () => {
    const onInit = vi.fn();
    const api: { current?: CarouselApi } = {};
    render(
      <Example
        setApi={(next) => {
          next.on("init", onInit);
          api.current = next;
        }}
      />,
    );
    await pause();
    apiOf(api).off("init", onInit).on("init", onInit);
    await step(vi.fn());
    expect(onInit).toHaveBeenCalledTimes(1);
  });

  it("skips a late listener that left before the microtask ran", async () => {
    const { api } = await renderMeasured();
    const onInit = vi.fn();
    apiOf(api).on("init", onInit).off("init", onInit);
    await step(vi.fn());
    expect(onInit).not.toHaveBeenCalled();
  });

  it("tells a late listener nothing once the carousel is destroyed (pin)", async () => {
    const { api } = await renderMeasured();
    apiOf(api).destroy();
    const onInit = vi.fn();
    apiOf(api).on("init", onInit);
    await step(vi.fn());
    expect(onInit).not.toHaveBeenCalled();
  });

  it("does not run again when the carousel reInits", async () => {
    const onInit = vi.fn();
    const api: { current?: CarouselApi } = {};
    render(
      <Example
        setApi={(next) => {
          next.on("init", onInit);
          api.current = next;
        }}
      />,
    );
    await pause();
    await step(() => {
      apiOf(api).reInit({ loop: true });
    });
    await pause();
    expect(onInit).toHaveBeenCalledTimes(1);
  });
});

describe("StrictMode and unmount", () => {
  it("StrictMode sets up once, and again after a hide and show: one init event, one live plugin, the observers a plain render keeps", async () => {
    stubObservers();
    const plain = render(<Example />);
    await pause();
    const baseline = watching();
    plain.unmount();
    FakeIntersectionObserver.instances = [];
    FakeMutationObserver.instances = [];
    FakeResizeObserver.instances = [];

    const plugin = makePlugin();
    const onInit = vi.fn();
    const setApi = (api: CarouselApi): void => {
      api.on("init", onInit);
    };
    const live = (): number =>
      plugin.init.mock.calls.length - plugin.destroy.mock.calls.length;
    const tree = (mode: "hidden" | "visible") => (
      <StrictMode>
        <Activity mode={mode}>
          <Example plugins={[plugin]} setApi={setApi} />
        </Activity>
      </StrictMode>
    );
    const view = render(tree("visible"));
    await pause();

    expect(onInit).toHaveBeenCalledTimes(1);
    expect(live()).toBe(1);
    expect(baseline).toBeGreaterThan(0);
    expect(watching()).toBe(baseline);

    view.rerender(tree("hidden"));
    await pause();
    expect(live()).toBe(0);
    expect(watching()).toBe(0);

    view.rerender(tree("visible"));
    await pause();
    expect(onInit).toHaveBeenCalledTimes(2);
    expect(live()).toBe(1);
    expect(watching()).toBe(baseline);

    view.unmount();
    expect(plugin.destroy).toHaveBeenCalledTimes(plugin.init.mock.calls.length);
    expect(watching()).toBe(0);
  });

  it("unmount disconnects every observer and removes every listener it added to the viewport", async () => {
    stubObservers();
    const add = vi.spyOn(EventTarget.prototype, "addEventListener");
    const remove = vi.spyOn(EventTarget.prototype, "removeEventListener");
    const { unmount } = await renderMeasured();
    const viewport = viewportOf();
    expect(watching()).toBeGreaterThan(0);

    unmount();

    expect(watching()).toBe(0);
    const added = listenersOn(add, viewport);
    expect(added.length).toBeGreaterThan(0);
    added.forEach((listener) => {
      expect(listenersOn(remove, viewport)).toContainEqual(listener);
    });
  });

  it("unmount runs destroy once and clears the listeners and the plugins", async () => {
    const plugin = makePlugin();
    const { api, unmount } = await renderMeasured({ plugins: [plugin] });
    const onDestroy = vi.fn();
    const onScroll = vi.fn();
    apiOf(api).on("destroy", onDestroy);
    apiOf(api).on("scroll", onScroll);

    unmount();
    apiOf(api).emit("scroll");

    expect(onDestroy).toHaveBeenCalledTimes(1);
    expect(onScroll).not.toHaveBeenCalled();
    expect(plugin.destroy).toHaveBeenCalledTimes(1);
  });
});

describe("options that reInit and the opts prop both set", () => {
  it("a prop change after a reInit applies", async () => {
    const { api, rerender } = await renderMeasured();
    await step(() => {
      apiOf(api).reInit({ loop: true });
    });
    expect(apiOf(api).canScrollPrev()).toBe(true);

    rerender(<Example opts={{ loop: false }} />);
    await pause();

    expect(apiOf(api).canScrollPrev()).toBe(false);
  });

  it("a reInit after a prop change applies (pin)", async () => {
    const { api, rerender } = await renderMeasured();
    rerender(<Example opts={{ loop: false }} />);
    await pause();
    await step(() => {
      apiOf(api).reInit({ loop: true });
    });
    expect(apiOf(api).canScrollPrev()).toBe(true);
  });

  it("what a reInit set stays when the prop changes other options (pin)", async () => {
    const { api, rerender } = await renderMeasured();
    await step(() => {
      apiOf(api).reInit({ loop: true });
    });

    rerender(<Example opts={{ slidesToScroll: 2 }} />);
    await pause();

    expect(apiOf(api).canScrollPrev()).toBe(true);
    expect(apiOf(api).scrollSnapList()).toHaveLength(2);
  });

  it("a prop that goes A, B, A after a reInit follows the props", async () => {
    const { api, rerender } = await renderMeasured({ opts: { loop: false } });
    await step(() => {
      apiOf(api).reInit({ loop: true });
    });
    expect(apiOf(api).canScrollPrev()).toBe(true);

    await step(() => {
      rerender(<Example opts={{ align: "end", loop: false }} />);
    });
    await pause();
    expect(apiOf(api).canScrollPrev()).toBe(false);

    const onReInit = vi.fn();
    apiOf(api).on("reInit", onReInit);
    await step(() => {
      rerender(<Example opts={{ loop: false }} />);
    });
    await pause();

    expect(apiOf(api).canScrollPrev()).toBe(false);
    expect(onReInit).not.toHaveBeenCalled();
  });

  it("a prop that comes back equal does not undo a reInit (pin)", async () => {
    const { api, rerender } = await renderMeasured({
      opts: { align: "start" },
    });
    await step(() => {
      apiOf(api).reInit({ loop: true });
    });

    rerender(<Example opts={{ align: "start" }} />);
    await pause();

    expect(apiOf(api).canScrollPrev()).toBe(true);
  });

  it("a prop change after a reInit runs reInit once", async () => {
    const { api, rerender } = await renderMeasured();
    await step(() => {
      apiOf(api).reInit({ slidesToScroll: 2 });
    });
    await pause();
    const onReInit = vi.fn();
    apiOf(api).on("reInit", onReInit);

    await step(() => {
      rerender(<Example opts={{ slidesToScroll: 1 }} />);
    });
    await pause();

    expect(onReInit).toHaveBeenCalledTimes(1);
    expect(apiOf(api).scrollSnapList()).toHaveLength(4);
  });
});

describe("breakpoints that reInit passes", () => {
  it("merge into the ones in force, query by query", async () => {
    stubMatchMedia(new Set(["(min-width: 600px)"]));
    const { api } = await renderMeasured({
      opts: { breakpoints: { "(min-width: 600px)": { loop: true } } },
    });

    await step(() => {
      apiOf(api).reInit({
        breakpoints: { "(min-width: 600px)": { slidesToScroll: 2 } },
      });
    });

    expect(apiOf(api).canScrollPrev()).toBe(true);
    expect(apiOf(api).scrollSnapList()).toHaveLength(2);
  });

  it("add a query next to the ones in force", async () => {
    const media = stubMatchMedia(new Set());
    const { api } = await renderMeasured({
      opts: { breakpoints: { "(min-width: 600px)": { loop: true } } },
    });
    await step(() => {
      apiOf(api).reInit({
        breakpoints: { "(min-width: 900px)": { slidesToScroll: 2 } },
      });
    });

    media.change("(min-width: 600px)", true);
    media.change("(min-width: 900px)", true);
    await pause();

    expect(apiOf(api).canScrollPrev()).toBe(true);
    expect(apiOf(api).scrollSnapList()).toHaveLength(2);
  });

  it("are merged query by query by the options handler of a plugin", () => {
    expect(
      optionsHandler.mergeOptions<CarouselOptions>(
        { breakpoints: { a: { loop: true } }, dragFree: true },
        { breakpoints: { a: { align: "start" }, b: { loop: false } } },
      ),
    ).toEqual({
      breakpoints: { a: { align: "start", loop: true }, b: { loop: false } },
      dragFree: true,
    });
  });
});

describe("keys on a vertical carousel, with a modifier or already taken", () => {
  it.each(["altKey", "ctrlKey", "metaKey", "shiftKey"])(
    "ArrowRight with %s is left to the browser",
    async (modifier) => {
      const { api } = await renderMeasured({ orientation: "vertical" });
      const left = fireEvent.keyDown(viewportOf(), {
        key: "ArrowRight",
        [modifier]: true,
      });
      expect(left).toBe(true);
      expect(apiOf(api).selectedScrollSnap()).toBe(0);
    },
  );

  it("ArrowRight that a listener already took does not page", async () => {
    const { api } = await renderMeasured({ orientation: "vertical" });
    viewportOf().addEventListener("keydown", (event) => {
      event.preventDefault();
    });
    fireEvent.keyDown(viewportOf(), { key: "ArrowRight" });
    expect(apiOf(api).selectedScrollSnap()).toBe(0);
  });
});
