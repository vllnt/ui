import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  apiOf,
  contentOf,
  Example,
  FakeIntersectionObserver,
  FakeResizeObserver,
  makePlugin,
  mockLayout,
  pause,
  renderMeasured,
  slideAt,
  slidesOf,
  step,
  stubMatchMedia,
  viewportOf,
} from "./__tests__/carousel-harness";
import { Carousel, CarouselContent, CarouselItem } from "./carousel";
import type { CarouselApi } from "./carousel-api";

let restoreLayout: () => void;

beforeEach(() => {
  restoreLayout = mockLayout(4);
  FakeIntersectionObserver.instances = [];
  FakeResizeObserver.instances = [];
});

afterEach(() => {
  restoreLayout();
  vi.unstubAllGlobals();
});

function carouselObserver(): FakeIntersectionObserver {
  const own = FakeIntersectionObserver.instances.find(
    (instance) => instance.options?.root === viewportOf(),
  );
  if (!own) {
    throw new Error(
      "The carousel made no IntersectionObserver on its viewport",
    );
  }
  return own;
}

describe("CarouselApi members", () => {
  it("scrollProgress reports how far the slides have scrolled, from 0 to 1", async () => {
    stubMatchMedia(new Set(["(prefers-reduced-motion: reduce)"]));
    const { api } = await renderMeasured();
    expect(apiOf(api).scrollProgress()).toBe(0);
    await step(() => {
      apiOf(api).scrollTo(3);
    });
    expect(apiOf(api).scrollProgress()).toBe(1);
  });

  it("previousScrollSnap reports the page before the latest change", async () => {
    const { api } = await renderMeasured();
    expect(apiOf(api).previousScrollSnap()).toBe(0);
    await step(() => {
      apiOf(api).scrollTo(2);
    });
    expect(apiOf(api).previousScrollSnap()).toBe(0);
    await step(() => {
      apiOf(api).scrollTo(3);
    });
    expect(apiOf(api).previousScrollSnap()).toBe(2);
  });

  it("rootNode, containerNode and slideNodes give the viewport, the content and the slides", async () => {
    const { api } = await renderMeasured();
    expect(apiOf(api).rootNode()).toBe(viewportOf());
    expect(apiOf(api).containerNode()).toBe(contentOf());
    expect(apiOf(api).slideNodes()).toHaveLength(4);
    expect(apiOf(api).slideNodes()).toEqual(slidesOf());
  });

  it("emit runs the listeners of an event with the api and the event name", async () => {
    const { api } = await renderMeasured();
    const listener = vi.fn();
    apiOf(api).on("scroll", listener);
    apiOf(api).emit("scroll");
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(apiOf(api), "scroll");
  });

  it("scrollTo, scrollNext and scrollPrev take the jump flag (pin: the move itself is not instant, ui-sdk animates it)", async () => {
    const { api } = await renderMeasured();
    await step(() => {
      apiOf(api).scrollTo(2, true);
    });
    expect(apiOf(api).selectedScrollSnap()).toBe(2);
    await step(() => {
      apiOf(api).scrollPrev(true);
    });
    expect(apiOf(api).selectedScrollSnap()).toBe(1);
    await step(() => {
      apiOf(api).scrollNext(true);
    });
    expect(apiOf(api).selectedScrollSnap()).toBe(2);
  });
});

describe("slides in view", () => {
  beforeEach(() => {
    vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
  });

  it("slidesInView and slidesNotInView follow what the observer reports, and slidesInView runs on a change only", async () => {
    const { api } = await renderMeasured();
    const onChange = vi.fn();
    apiOf(api).on("slidesInView", onChange);

    act(() => {
      carouselObserver().report({ 0: 1, 1: 0.4, 2: 0, 3: 0 });
    });
    expect(apiOf(api).slidesInView()).toEqual([0, 1]);
    expect(apiOf(api).slidesNotInView()).toEqual([2, 3]);
    expect(onChange).toHaveBeenCalledTimes(1);

    act(() => {
      carouselObserver().report({ 0: 0, 2: 1 });
    });
    expect(apiOf(api).slidesInView()).toEqual([1, 2]);
    expect(onChange).toHaveBeenCalledTimes(2);

    act(() => {
      carouselObserver().report({ 1: 1 });
    });
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("inViewThreshold sets how much of a slide has to show", async () => {
    const { api } = await renderMeasured({ opts: { inViewThreshold: 0.5 } });
    expect(carouselObserver().options?.threshold).toBe(0.5);
    act(() => {
      carouselObserver().report({ 0: 0.6, 1: 0.4 });
    });
    expect(apiOf(api).slidesInView()).toEqual([0]);
  });

  it("watches the slides that come after the first render", async () => {
    const { rerender } = await renderMeasured();
    expect(carouselObserver().observed.size).toBe(4);
    rerender(<Example count={5} />);
    await pause();
    expect(carouselObserver().observed.size).toBe(5);
  });

  it("slidesInView empties, and runs, when the last slide goes", async () => {
    const { api, rerender } = await renderMeasured();
    act(() => {
      carouselObserver().report({ 0: 1, 1: 1 });
    });
    const onChange = vi.fn();
    apiOf(api).on("slidesInView", onChange);

    rerender(<Example count={0} />);
    await pause();

    expect(apiOf(api).slidesInView()).toEqual([]);
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

describe("CarouselApi events", () => {
  it("scroll, pointerDown and pointerUp follow the viewport", async () => {
    const { api } = await renderMeasured();
    const onScroll = vi.fn();
    const onDown = vi.fn();
    const onUp = vi.fn();
    apiOf(api).on("scroll", onScroll);
    apiOf(api).on("pointerDown", onDown);
    apiOf(api).on("pointerUp", onUp);

    fireEvent.scroll(viewportOf());
    fireEvent.pointerDown(viewportOf());
    fireEvent.pointerUp(viewportOf());

    expect(onScroll).toHaveBeenCalledTimes(1);
    expect(onDown).toHaveBeenCalledTimes(1);
    expect(onUp).toHaveBeenCalledTimes(1);
  });

  it("settle runs once the slides come to rest on a page", async () => {
    stubMatchMedia(new Set(["(prefers-reduced-motion: reduce)"]));
    const { api } = await renderMeasured();
    const onSettle = vi.fn();
    apiOf(api).on("settle", onSettle);
    await step(() => {
      apiOf(api).scrollTo(2);
    });
    expect(onSettle).toHaveBeenCalledTimes(1);
    expect(onSettle).toHaveBeenCalledWith(apiOf(api), "settle");
  });

  it("resize runs when the carousel changes size, and not for the observer's first report", async () => {
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    const { api } = await renderMeasured();
    const onResize = vi.fn();
    apiOf(api).on("resize", onResize);
    expect(onResize).not.toHaveBeenCalled();

    act(() => {
      FakeResizeObserver.instances.forEach((observer) => {
        observer.resize();
      });
    });
    expect(onResize).toHaveBeenCalledTimes(1);
  });

  it("watchResize false stops resize", async () => {
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    const { api } = await renderMeasured({ opts: { watchResize: false } });
    const onResize = vi.fn();
    apiOf(api).on("resize", onResize);
    act(() => {
      FakeResizeObserver.instances.forEach((observer) => {
        observer.resize();
      });
    });
    expect(onResize).not.toHaveBeenCalled();
  });

  it("slidesChanged runs when a slide comes or goes", async () => {
    const { api, rerender } = await renderMeasured();
    const onChanged = vi.fn();
    apiOf(api).on("slidesChanged", onChanged);
    rerender(<Example count={5} />);
    await pause();
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  it("watchSlides false stops slidesChanged", async () => {
    const { api, rerender } = await renderMeasured({
      opts: { watchSlides: false },
    });
    const onChanged = vi.fn();
    apiOf(api).on("slidesChanged", onChanged);
    rerender(<Example count={5} opts={{ watchSlides: false }} />);
    await pause();
    expect(onChanged).not.toHaveBeenCalled();
  });

  it("slideFocusStart and slideFocus run when a slide takes focus", async () => {
    const { api } = await renderMeasured();
    const order: string[] = [];
    apiOf(api).on("slideFocusStart", () => {
      order.push("start");
    });
    apiOf(api).on("slideFocus", () => {
      order.push("focus");
    });

    await step(() => {
      fireEvent.focusIn(slideAt(1));
    });

    expect(order).toEqual(["start", "focus"]);
  });

  it("watchFocus false stops the focus events", async () => {
    const { api } = await renderMeasured({ opts: { watchFocus: false } });
    const onStart = vi.fn();
    apiOf(api).on("slideFocusStart", onStart);
    await step(() => {
      fireEvent.focusIn(slideAt(1));
    });
    expect(onStart).not.toHaveBeenCalled();
  });
});

describe("reInit and destroy", () => {
  it("reInit applies new options, keeps the page and runs reInit", async () => {
    const { api } = await renderMeasured();
    const onReInit = vi.fn();
    apiOf(api).on("reInit", onReInit);
    await step(() => {
      apiOf(api).scrollTo(1);
    });
    expect(apiOf(api).canScrollPrev()).toBe(true);

    await step(() => {
      apiOf(api).reInit({ slidesToScroll: 2 });
    });
    await pause();
    expect(apiOf(api).scrollSnapList()).toHaveLength(2);
    expect(onReInit).toHaveBeenCalledTimes(1);
  });

  it("reInit runs once, after the new options have laid the pages out", async () => {
    const { api } = await renderMeasured();
    const pages: number[] = [];
    apiOf(api).on("reInit", (source) => {
      pages.push(source.scrollSnapList().length);
    });

    await step(() => {
      apiOf(api).reInit({ slidesToScroll: 2 });
    });
    await pause();

    expect(pages).toEqual([2]);
  });

  it("reInit with a startIndex runs once too", async () => {
    const { api } = await renderMeasured();
    const onReInit = vi.fn();
    apiOf(api).on("reInit", onReInit);

    await step(() => {
      apiOf(api).reInit({ startIndex: 2 });
    });
    await pause();

    expect(onReInit).toHaveBeenCalledTimes(1);
  });

  it("reInit turns loop on while the carousel stays where it is", async () => {
    const { api } = await renderMeasured();
    expect(apiOf(api).canScrollPrev()).toBe(false);
    await step(() => {
      apiOf(api).reInit({ loop: true });
    });
    expect(apiOf(api).canScrollPrev()).toBe(true);
    expect(apiOf(api).selectedScrollSnap()).toBe(0);
  });

  it("reInit goes to the startIndex it is given", async () => {
    const { api } = await renderMeasured();
    await step(() => {
      apiOf(api).reInit({ startIndex: 2 });
    });
    expect(apiOf(api).selectedScrollSnap()).toBe(2);
  });

  it("reInit without arguments only runs reInit", async () => {
    const { api } = await renderMeasured();
    const onReInit = vi.fn();
    apiOf(api).on("reInit", onReInit);
    await step(() => {
      apiOf(api).reInit();
    });
    await pause();
    expect(onReInit).toHaveBeenCalledTimes(1);
    expect(apiOf(api).selectedScrollSnap()).toBe(0);
  });

  it("destroy runs destroy, drops the listeners, ignores scrolling and stops swiping", async () => {
    const { api } = await renderMeasured();
    const onDestroy = vi.fn();
    const onSelect = vi.fn();
    apiOf(api).on("destroy", onDestroy);
    apiOf(api).on("select", onSelect);

    await step(() => {
      apiOf(api).destroy();
    });
    expect(onDestroy).toHaveBeenCalledTimes(1);

    await step(() => {
      apiOf(api).scrollNext();
    });
    expect(apiOf(api).selectedScrollSnap()).toBe(0);
    expect(onSelect).not.toHaveBeenCalled();
    expect(viewportOf()).toHaveStyle({ overflowX: "hidden" });
  });
});

describe("plugins", () => {
  it("sets up a plugin with the api and an options handler before setApi, and tears it down on unmount", async () => {
    const plugin = makePlugin();
    const setApi = vi.fn();
    const { unmount } = render(<Example plugins={[plugin]} setApi={setApi} />);
    await pause();

    expect(plugin.init).toHaveBeenCalledTimes(1);
    const [pluginApi, handler] = plugin.init.mock.calls[0] as [
      CarouselApi,
      {
        mergeOptions: (a: object, b: object) => object;
      },
    ];
    expect(pluginApi).toBe(setApi.mock.calls[0]?.[0]);
    expect(
      handler.mergeOptions({ align: "start", loop: false }, { loop: true }),
    ).toEqual({
      align: "start",
      loop: true,
    });
    expect(plugin.init.mock.invocationCallOrder[0]).toBeLessThan(
      setApi.mock.invocationCallOrder[0] ?? 0,
    );
    expect(pluginApi.plugins()).toEqual({ probe: plugin });

    unmount();
    expect(plugin.destroy).toHaveBeenCalledTimes(1);
  });

  it("runs init before the init event, which a plugin can listen to", async () => {
    const onInit = vi.fn();
    const plugin = makePlugin();
    plugin.init.mockImplementation((pluginApi: CarouselApi) => {
      pluginApi.on("init", onInit);
    });
    render(<Example plugins={[plugin]} />);
    await pause();
    expect(onInit).toHaveBeenCalledTimes(1);
  });

  it("keeps a plugin that comes back equal, and swaps one that changed", async () => {
    const first = makePlugin("probe", { delay: 1 });
    const view = render(<Example plugins={[first]} />);
    await pause();

    const same = makePlugin("probe", { delay: 1 });
    view.rerender(<Example plugins={[same]} />);
    await pause();
    expect(first.init).toHaveBeenCalledTimes(1);
    expect(first.destroy).not.toHaveBeenCalled();
    expect(same.init).not.toHaveBeenCalled();

    const changed = makePlugin("probe", { delay: 2 });
    view.rerender(<Example plugins={[changed]} />);
    await pause();
    expect(first.destroy).toHaveBeenCalledTimes(1);
    expect(changed.init).toHaveBeenCalledTimes(1);
  });

  it("reInit swaps the plugins it is given", async () => {
    const first = makePlugin("first");
    const second = makePlugin("second");
    const { api } = await renderMeasured({ plugins: [first] });
    await step(() => {
      apiOf(api).reInit(undefined, [second]);
    });
    expect(first.destroy).toHaveBeenCalledTimes(1);
    expect(second.init).toHaveBeenCalledTimes(1);
    expect(Object.keys(apiOf(api).plugins())).toEqual(["second"]);
  });

  it("destroy tears the plugins down", async () => {
    const plugin = makePlugin();
    const { api } = await renderMeasured({ plugins: [plugin] });
    await step(() => {
      apiOf(api).destroy();
    });
    expect(plugin.destroy).toHaveBeenCalledTimes(1);
  });

  it("the options handler picks the breakpoints that match", async () => {
    stubMatchMedia(new Set(["(min-width: 600px)"]));
    const plugin = makePlugin();
    await renderMeasured({ plugins: [plugin] });
    const [, handler] = plugin.init.mock.calls[0] as [
      CarouselApi,
      { optionsAtMedia: (options: object) => { loop?: boolean } },
    ];
    expect(
      handler.optionsAtMedia({
        breakpoints: { "(min-width: 600px)": { loop: true } },
        loop: false,
      }).loop,
    ).toBe(true);
    expect(
      handler.optionsAtMedia({
        breakpoints: { "(min-width: 900px)": { loop: true } },
        loop: false,
      }).loop,
    ).toBe(false);
  });
});

describe("opts", () => {
  it("breakpoints apply the options of the queries that match, and follow them", async () => {
    const media = stubMatchMedia(new Set());
    const { api } = await renderMeasured({
      opts: { breakpoints: { "(min-width: 600px)": { loop: true } } },
    });
    expect(apiOf(api).canScrollPrev()).toBe(false);

    media.change("(min-width: 600px)", true);
    expect(apiOf(api).canScrollPrev()).toBe(true);

    media.change("(min-width: 600px)", false);
    expect(apiOf(api).canScrollPrev()).toBe(false);
  });

  it("breakpoints that match from the start apply to the first measured render", async () => {
    stubMatchMedia(new Set(["(min-width: 600px)"]));
    const { api } = await renderMeasured({
      opts: { breakpoints: { "(min-width: 600px)": { loop: true } } },
    });
    expect(apiOf(api).canScrollPrev()).toBe(true);
  });

  it("active false turns swiping off", async () => {
    await renderMeasured({ opts: { active: false } });
    expect(viewportOf()).toHaveStyle({ overflowX: "hidden" });
  });

  it("axis does not override orientation (pin: as in 0.3.0, orientation wins)", async () => {
    await renderMeasured({ opts: { axis: "y" } });
    expect(screen.getByRole("region")).toHaveAttribute(
      "data-orientation",
      "horizontal",
    );
  });

  it("takes containScroll, direction, dragThreshold and duration without changing the pages (pin)", async () => {
    const { api } = await renderMeasured({
      opts: {
        containScroll: "keepSnaps",
        direction: "rtl",
        dragThreshold: 20,
        duration: 40,
      },
    });
    expect(apiOf(api).scrollSnapList()).toHaveLength(4);
  });
});

describe("keys on a vertical carousel", () => {
  it("ArrowRight and ArrowLeft page it, as in 0.3.0, and ArrowDown still does", async () => {
    const { api } = await renderMeasured({ orientation: "vertical" });
    fireEvent.keyDown(viewportOf(), { key: "ArrowRight" });
    expect(apiOf(api).selectedScrollSnap()).toBe(1);
    fireEvent.keyDown(viewportOf(), { key: "ArrowLeft" });
    expect(apiOf(api).selectedScrollSnap()).toBe(0);
    fireEvent.keyDown(viewportOf(), { key: "ArrowDown" });
    expect(apiOf(api).selectedScrollSnap()).toBe(1);
  });

  it("ArrowRight in a field inside a slide moves the caret and does not page (pin)", async () => {
    const api: { current?: CarouselApi } = {};
    render(
      <Carousel
        aria-label="Fields"
        orientation="vertical"
        setApi={(next) => {
          api.current = next;
        }}
      >
        <CarouselContent>
          <CarouselItem data-top={0}>
            <input aria-label="Note" />
          </CarouselItem>
          <CarouselItem data-top={100}>Two</CarouselItem>
        </CarouselContent>
      </Carousel>,
    );
    await pause();
    fireEvent.keyDown(screen.getByRole("textbox", { name: "Note" }), {
      key: "ArrowRight",
    });
    expect(apiOf(api).selectedScrollSnap()).toBe(0);
  });

  it("ArrowRight on a horizontal carousel pages one step, not two (pin)", async () => {
    const { api } = await renderMeasured();
    fireEvent.keyDown(viewportOf(), { key: "ArrowRight" });
    expect(apiOf(api).selectedScrollSnap()).toBe(1);
  });
});

describe("setApi with no slides yet", () => {
  it("still hands over the api, which has no pages yet", async () => {
    const setApi = vi.fn();
    render(<Example count={0} setApi={setApi} />);
    await pause();
    expect(setApi).toHaveBeenCalledTimes(1);
    const [api] = setApi.mock.calls[0] as [CarouselApi];
    expect(api.scrollSnapList()).toEqual([]);
  });

  it("runs reInit once the slides arrive, and hands the api over once", async () => {
    const setApi = vi.fn();
    const view = render(<Example count={0} setApi={setApi} />);
    await pause();
    const [api] = setApi.mock.calls[0] as [CarouselApi];
    const onReInit = vi.fn();
    api.on("reInit", onReInit);

    view.rerender(<Example count={4} setApi={setApi} />);
    await pause();

    expect(api.scrollSnapList()).toHaveLength(4);
    expect(onReInit).toHaveBeenCalledTimes(1);
    expect(setApi).toHaveBeenCalledTimes(1);
  });
});

describe("opts that change", () => {
  it("runs reInit when a prop changes the options in force", async () => {
    const { api, rerender } = await renderMeasured();
    const onReInit = vi.fn();
    apiOf(api).on("reInit", onReInit);

    rerender(<Example opts={{ loop: true }} />);
    await pause();

    expect(onReInit).toHaveBeenCalledTimes(1);
    expect(apiOf(api).canScrollPrev()).toBe(true);
  });

  it("does not run reInit for options that come back equal", async () => {
    const { api, rerender } = await renderMeasured({ opts: { loop: true } });
    const onReInit = vi.fn();
    apiOf(api).on("reInit", onReInit);

    rerender(<Example opts={{ loop: true }} />);
    await pause();

    expect(onReInit).not.toHaveBeenCalled();
  });
});
