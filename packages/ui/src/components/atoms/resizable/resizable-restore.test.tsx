import * as React from "react";

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, type Mock, vi } from "vitest";

import {
  type GroupImperativeHandle,
  type GroupProps,
  type Layout,
  type PanelImperativeHandle,
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
  type ResizeHandler,
} from "./resizable";

const PANEL = '[data-slot="resizable-panel"]';

const observers: RecordedObserver[] = [];

/** A ResizeObserver that keeps what it watches, so a test can say a size changed. */
class RecordedObserver implements ResizeObserver {
  readonly callback: ResizeObserverCallback;
  readonly disconnect = vi.fn();
  readonly observed: Element[] = [];

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    observers.push(this);
  }

  observe(target: Element): void {
    this.observed.push(target);
  }

  unobserve(): void {
    return;
  }
}

/** Swaps in the recording ResizeObserver, and forgets the ones an earlier test made. */
function recordResizes(): void {
  observers.length = 0;
  vi.stubGlobal("ResizeObserver", RecordedObserver);
}

/** The observers that watch panels, which are the ones that tell `onResize`. */
function panelObservers(): RecordedObserver[] {
  return observers.filter((observer) =>
    observer.observed.some((target) => target.matches(PANEL)),
  );
}

function rectOf(size: number): DOMRect {
  return {
    bottom: size,
    height: size,
    left: 0,
    right: size,
    toJSON: () => ({}),
    top: 0,
    width: size,
    x: 0,
    y: 0,
  };
}

/** The whole-pixel length of an element, which jsdom leaves at 0. */
function setLength(element: Element, size: number): void {
  Object.defineProperty(element, "offsetWidth", {
    configurable: true,
    value: size,
  });
  Object.defineProperty(element, "offsetHeight", {
    configurable: true,
    value: size,
  });
}

/** The ids of the panels that a live ResizeObserver watches. */
function watched(): string[] {
  return panelObservers()
    .filter((observer) => observer.disconnect.mock.calls.length === 0)
    .flatMap((observer) =>
      observer.observed.filter((target) => target.matches(PANEL)),
    )
    .map((target) => target.id)
    .sort();
}

/** jsdom has no layout, so each panel measures `size` px along both axes. */
async function measure(container: HTMLElement, size = 500): Promise<void> {
  container.querySelectorAll(PANEL).forEach((panel) => {
    vi.spyOn(panel, "getBoundingClientRect").mockReturnValue(rectOf(size));
    setLength(panel, size);
  });
  await act(async () => {
    await Promise.resolve();
  });
}

function handles(): HTMLElement[] {
  return screen.getAllByRole("separator");
}

function handleAt(index = 0): HTMLElement {
  const handle = handles()[index];
  if (!handle) {
    throw new Error(`no separator at ${index}`);
  }
  return handle;
}

async function valueOf(index = 0): Promise<number> {
  await waitFor(() => {
    expect(handles()[index]).toHaveAttribute("aria-valuenow");
  });
  return Number(handles()[index]?.getAttribute("aria-valuenow"));
}

function press(handle: HTMLElement, key: string, init = {}): void {
  fireEvent.keyDown(handle, { key, ...init });
  fireEvent.keyUp(handle, { key, ...init });
}

/** Moves the first handle one step right, whatever the step is, and gives the new size. */
async function nudge(): Promise<number> {
  const before = await valueOf();
  press(handleAt(), "ArrowRight");
  const after = await valueOf();
  expect(after).toBeGreaterThan(before);
  return after;
}

type Callbacks = Pick<GroupProps, "onLayoutChange" | "onLayoutChanged">;

type LayoutSpy = Mock<(layout: Layout) => void>;

function layoutSpy(): LayoutSpy {
  return vi.fn<(layout: Layout) => void>();
}

/** The layout a callback got last. */
function lastLayout(spy: LayoutSpy): Layout {
  const layout = spy.mock.lastCall?.[0];
  if (!layout) {
    throw new Error("the callback never ran");
  }
  return layout;
}

const total = (layout: Layout): number =>
  Object.values(layout).reduce((sum, size) => sum + size, 0);

const idsOf = (layout: Layout): string[] => Object.keys(layout).sort();

/** Two panels with a handle between them. */
function Halves(props: Callbacks): React.JSX.Element {
  return (
    <ResizablePanelGroup {...props}>
      <ResizablePanel defaultSize="50%" id="left" />
      <ResizableHandle />
      <ResizablePanel id="right" />
    </ResizablePanelGroup>
  );
}

/** A group whose sidebar a button shows and hides. */
function Switchable(props: Callbacks): React.JSX.Element {
  const [open, setOpen] = React.useState(true);
  return (
    <>
      <button
        onClick={() => {
          setOpen((value) => !value);
        }}
        type="button"
      >
        toggle
      </button>
      <ResizablePanelGroup {...props}>
        {open ? (
          <>
            <ResizablePanel defaultSize="30%" id="sidebar" />
            <ResizableHandle />
          </>
        ) : undefined}
        <ResizablePanel id="main" />
      </ResizablePanelGroup>
    </>
  );
}

function toggle(): void {
  fireEvent.click(screen.getByRole("button", { name: "toggle" }));
}

/** A group whose second panel a button replaces with one that has a `minSize` of 40%. */
function Replaceable(
  props: Callbacks & Pick<GroupProps, "groupRef">,
): React.JSX.Element {
  const [id, setId] = React.useState("b");
  return (
    <>
      <button
        onClick={() => {
          setId("c");
        }}
        type="button"
      >
        swap
      </button>
      <ResizablePanelGroup {...props}>
        <ResizablePanel defaultSize="50%" id="a" />
        <ResizableHandle />
        <ResizablePanel
          id={id}
          key={id}
          minSize={id === "c" ? "40%" : undefined}
        />
      </ResizablePanelGroup>
    </>
  );
}

function swap(): void {
  fireEvent.click(screen.getByRole("button", { name: "swap" }));
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("sizes keep the units react-resizable-panels read", () => {
  it("reads a number as pixels", async () => {
    const { container } = render(
      <ResizablePanelGroup>
        <ResizablePanel defaultSize={200} id="a" />
        <ResizableHandle />
        <ResizablePanel id="b" />
      </ResizablePanelGroup>,
    );
    await measure(container);
    expect(await valueOf()).toBe(20);
  });

  it("reads minSize and maxSize in pixels", async () => {
    const { container } = render(
      <ResizablePanelGroup>
        <ResizablePanel defaultSize="50%" id="a" maxSize={700} minSize={400} />
        <ResizableHandle />
        <ResizablePanel id="b" />
      </ResizablePanelGroup>,
    );
    await measure(container);
    await valueOf();
    expect(handles()[0]).toHaveAttribute("aria-valuemin", "40");
    expect(handles()[0]).toHaveAttribute("aria-valuemax", "70");
  });

  it("reads a string without a unit as a percentage", async () => {
    const { container } = render(
      <ResizablePanelGroup>
        <ResizablePanel defaultSize="25" id="a" />
        <ResizableHandle />
        <ResizablePanel id="b" />
      </ResizablePanelGroup>,
    );
    await measure(container);
    expect(await valueOf()).toBe(25);
  });

  it("reads vw against the window", async () => {
    vi.stubGlobal("innerWidth", 500);
    const { container } = render(
      <ResizablePanelGroup>
        <ResizablePanel defaultSize="50%" id="a" minSize="20vw" />
        <ResizableHandle />
        <ResizablePanel id="b" />
      </ResizablePanelGroup>,
    );
    await measure(container);
    await valueOf();
    expect(handles()[0]).toHaveAttribute("aria-valuemin", "10");
  });

  it("reads vh against the window", async () => {
    vi.stubGlobal("innerHeight", 500);
    const { container } = render(
      <ResizablePanelGroup>
        <ResizablePanel defaultSize="50%" id="a" minSize="20vh" />
        <ResizableHandle />
        <ResizablePanel id="b" />
      </ResizablePanelGroup>,
    );
    await measure(container);
    await valueOf();
    expect(handles()[0]).toHaveAttribute("aria-valuemin", "10");
  });

  it("reads em against the font size of the panel, not of the page", async () => {
    const { container } = render(
      <ResizablePanelGroup>
        <ResizablePanel
          defaultSize="15em"
          id="a"
          minSize="10em"
          style={{ fontSize: "20px" }}
        />
        <ResizableHandle />
        <ResizablePanel id="b" />
      </ResizablePanelGroup>,
    );
    await measure(container);
    expect(await valueOf()).toBe(30);
    expect(handles()[0]).toHaveAttribute("aria-valuemin", "20");
  });
});

describe("the layout as an object", () => {
  it("starts from a defaultLayout keyed by panel id", async () => {
    const { container } = render(
      <ResizablePanelGroup defaultLayout={{ left: 30, right: 70 }}>
        <ResizablePanel id="left" />
        <ResizableHandle />
        <ResizablePanel id="right" />
      </ResizablePanelGroup>,
    );
    await measure(container);
    expect(await valueOf()).toBe(30);
  });

  it("hands onLayoutChange the layout keyed by panel id", async () => {
    const onLayoutChange = vi.fn();
    const { container } = render(
      <ResizablePanelGroup onLayoutChange={onLayoutChange}>
        <ResizablePanel defaultSize="50%" id="left" />
        <ResizableHandle />
        <ResizablePanel id="right" />
      </ResizablePanelGroup>,
    );
    await measure(container);
    await valueOf();
    press(handleAt(), "ArrowRight");
    expect(onLayoutChange).toHaveBeenCalledWith(
      { left: 55, right: 45 },
      expect.anything(),
    );
  });

  it("calls onLayoutChanged once the interaction ends, with where it came from", async () => {
    const onLayoutChanged = vi.fn();
    const { container } = render(
      <ResizablePanelGroup onLayoutChanged={onLayoutChanged}>
        <ResizablePanel defaultSize="50%" id="left" />
        <ResizableHandle />
        <ResizablePanel id="right" />
      </ResizablePanelGroup>,
    );
    await measure(container);
    const handle = handleAt();
    await valueOf();
    onLayoutChanged.mockClear();
    fireEvent.keyDown(handle, { key: "ArrowRight" });
    expect(onLayoutChanged).not.toHaveBeenCalled();
    fireEvent.keyUp(handle, { key: "ArrowRight" });
    expect(onLayoutChanged).toHaveBeenCalledTimes(1);
    expect(onLayoutChanged).toHaveBeenCalledWith(
      { left: 55, right: 45 },
      { isUserInteraction: true, requestedLayout: { left: 55, right: 45 } },
    );
  });

  it("reads and sets the layout through groupRef", async () => {
    const groupRef = React.createRef<GroupImperativeHandle>();
    const { container } = render(
      <ResizablePanelGroup groupRef={groupRef}>
        <ResizablePanel defaultSize="50%" id="left" />
        <ResizableHandle />
        <ResizablePanel id="right" />
      </ResizablePanelGroup>,
    );
    await measure(container);
    await valueOf();
    expect(groupRef.current?.getLayout()).toEqual({ left: 50, right: 50 });
    act(() => {
      expect(groupRef.current?.setLayout({ left: 60, right: 40 })).toEqual({
        left: 60,
        right: 40,
      });
    });
    expect(await valueOf()).toBe(60);
  });
});

describe("the first layout", () => {
  function Mirror(): React.JSX.Element {
    const [layout, setLayout] = React.useState<Layout>({});
    return (
      <>
        <ResizablePanelGroup onLayoutChange={setLayout}>
          <ResizablePanel defaultSize="30%" id="sidebar" />
          <ResizableHandle />
          <ResizablePanel id="main" />
        </ResizablePanelGroup>
        <output data-testid="sidebar-size">{layout.sidebar}</output>
      </>
    );
  }

  it("calls onLayoutChange and onLayoutChanged once, before anyone drags", async () => {
    const onLayoutChange = vi.fn();
    const onLayoutChanged = vi.fn();
    const { container } = render(
      <ResizablePanelGroup
        onLayoutChange={onLayoutChange}
        onLayoutChanged={onLayoutChanged}
      >
        <ResizablePanel defaultSize="50%" id="left" />
        <ResizableHandle />
        <ResizablePanel id="right" />
      </ResizablePanelGroup>,
    );
    await measure(container);
    await valueOf();
    await measure(container);
    expect(onLayoutChange).toHaveBeenCalledTimes(1);
    expect(onLayoutChange).toHaveBeenCalledWith(
      { left: 50, right: 50 },
      expect.objectContaining({ canceled: false }),
    );
    expect(onLayoutChanged).toHaveBeenCalledTimes(1);
    expect(onLayoutChanged).toHaveBeenCalledWith(
      { left: 50, right: 50 },
      { isUserInteraction: false, requestedLayout: { left: 50, right: 50 } },
    );
  });

  it("lets onLayoutChange={setLayout} know every size before the first drag", async () => {
    const { container } = render(<Mirror />);
    await measure(container);
    await waitFor(() => {
      expect(screen.getByTestId("sidebar-size")).toHaveTextContent("30");
    });
  });

  it("pin: calls each callback once under StrictMode's double mount", async () => {
    const onLayoutChange = layoutSpy();
    const onLayoutChanged = layoutSpy();
    const { container } = render(
      <React.StrictMode>
        <Halves
          onLayoutChange={onLayoutChange}
          onLayoutChanged={onLayoutChanged}
        />
      </React.StrictMode>,
    );
    await measure(container);
    await valueOf();
    await measure(container);
    expect(onLayoutChange).toHaveBeenCalledTimes(1);
    expect(onLayoutChanged).toHaveBeenCalledTimes(1);
  });

  it("pin: calls each callback again when the group mounts again, as 4.6.2 does", async () => {
    const onLayoutChange = layoutSpy();
    const onLayoutChanged = layoutSpy();
    const first = render(
      <Halves
        onLayoutChange={onLayoutChange}
        onLayoutChanged={onLayoutChanged}
      />,
    );
    await measure(first.container);
    await valueOf();
    first.unmount();
    const second = render(
      <Halves
        onLayoutChange={onLayoutChange}
        onLayoutChanged={onLayoutChanged}
      />,
    );
    await measure(second.container);
    await valueOf();
    await measure(second.container);
    expect(onLayoutChange).toHaveBeenCalledTimes(2);
    expect(onLayoutChanged).toHaveBeenCalledTimes(2);
  });

  it("pin: tells nothing while the group has no panels, and both callbacks once they arrive", async () => {
    function Late(props: Callbacks): React.JSX.Element {
      const [ready, setReady] = React.useState(false);
      return (
        <>
          <button
            onClick={() => {
              setReady(true);
            }}
            type="button"
          >
            ready
          </button>
          <ResizablePanelGroup {...props}>
            {ready ? (
              <>
                <ResizablePanel defaultSize="50%" id="left" />
                <ResizableHandle />
                <ResizablePanel id="right" />
              </>
            ) : undefined}
          </ResizablePanelGroup>
        </>
      );
    }
    const onLayoutChange = layoutSpy();
    const onLayoutChanged = layoutSpy();
    const { container } = render(
      <Late
        onLayoutChange={onLayoutChange}
        onLayoutChanged={onLayoutChanged}
      />,
    );
    await measure(container);
    expect(onLayoutChange).not.toHaveBeenCalled();
    expect(onLayoutChanged).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "ready" }));
    await measure(container);
    await valueOf();
    await waitFor(() => {
      expect(onLayoutChange).toHaveBeenCalledTimes(1);
    });
    expect(lastLayout(onLayoutChange)).toEqual({ left: 50, right: 50 });
    expect(onLayoutChanged).toHaveBeenCalledTimes(1);
  });
});

describe("panels that come and go", () => {
  it("tells both callbacks the layout when a panel goes and when it comes back", async () => {
    const onLayoutChange = layoutSpy();
    const onLayoutChanged = layoutSpy();
    const { container } = render(
      <Switchable
        onLayoutChange={onLayoutChange}
        onLayoutChanged={onLayoutChanged}
      />,
    );
    await measure(container);
    await valueOf();
    await waitFor(() => {
      expect(onLayoutChange).toHaveBeenCalledTimes(1);
    });
    toggle();
    await waitFor(() => {
      expect(onLayoutChange).toHaveBeenCalledTimes(2);
    });
    expect(idsOf(lastLayout(onLayoutChange))).toEqual(["main"]);
    expect(total(lastLayout(onLayoutChange))).toBeCloseTo(100);
    expect(onLayoutChanged).toHaveBeenCalledTimes(2);
    expect(onLayoutChanged).toHaveBeenLastCalledWith(
      lastLayout(onLayoutChange),
      {
        isUserInteraction: false,
        requestedLayout: lastLayout(onLayoutChange),
      },
    );
    toggle();
    await waitFor(() => {
      expect(onLayoutChange).toHaveBeenCalledTimes(3);
    });
    expect(idsOf(lastLayout(onLayoutChange))).toEqual(["main", "sidebar"]);
    expect(total(lastLayout(onLayoutChange))).toBeCloseTo(100);
    expect(onLayoutChanged).toHaveBeenCalledTimes(3);
  });

  it("keeps an onLayoutChange={setLayout} mirror current when a panel is toggled", async () => {
    function Listed(): React.JSX.Element {
      const [layout, setLayout] = React.useState<Layout>({});
      return (
        <>
          <Switchable onLayoutChange={setLayout} />
          <output data-testid="ids">{idsOf(layout).join(",")}</output>
        </>
      );
    }
    const { container } = render(<Listed />);
    await measure(container);
    await waitFor(() => {
      expect(screen.getByTestId("ids")).toHaveTextContent("main,sidebar");
    });
    toggle();
    await waitFor(() => {
      expect(screen.getByTestId("ids")).toHaveTextContent(/^main$/);
    });
    toggle();
    await waitFor(() => {
      expect(screen.getByTestId("ids")).toHaveTextContent("main,sidebar");
    });
  });

  it("watches the panel that comes and stops watching the one that goes", async () => {
    recordResizes();
    const { container } = render(<Switchable />);
    await measure(container);
    await valueOf();
    expect(watched()).toEqual(["main", "sidebar"]);
    toggle();
    await waitFor(() => {
      expect(watched()).toEqual(["main"]);
    });
    toggle();
    await waitFor(() => {
      expect(watched()).toEqual(["main", "sidebar"]);
    });
  });

  it("watches the panel that replaces another in the same render", async () => {
    recordResizes();
    const { container } = render(<Replaceable />);
    await measure(container);
    await valueOf();
    expect(watched()).toEqual(["a", "b"]);
    swap();
    await waitFor(() => {
      expect(watched()).toEqual(["a", "c"]);
    });
  });

  it("reports the layout ui-sdk settles on, not the dragged one, when a panel is swapped after a drag", async () => {
    const groupRef = React.createRef<GroupImperativeHandle>();
    const onLayoutChange = layoutSpy();
    const onLayoutChanged = layoutSpy();
    const { container } = render(
      <Replaceable
        groupRef={groupRef}
        onLayoutChange={onLayoutChange}
        onLayoutChanged={onLayoutChanged}
      />,
    );
    await measure(container);
    await valueOf();
    [1, 2, 3, 4].forEach(() => {
      press(handleAt(), "ArrowRight");
    });
    await waitFor(() => {
      expect(handleAt()).toHaveAttribute("aria-valuenow", "70");
    });
    swap();
    await waitFor(() => {
      expect(idsOf(lastLayout(onLayoutChange))).toEqual(["a", "c"]);
      expect(lastLayout(onLayoutChange)).toEqual(groupRef.current?.getLayout());
      expect(lastLayout(onLayoutChanged)).toEqual(
        groupRef.current?.getLayout(),
      );
    });
    expect(lastLayout(onLayoutChange).c).toBeGreaterThanOrEqual(40);
    expect(onLayoutChange).not.toHaveBeenCalledWith(
      { a: 70, c: 30 },
      expect.anything(),
    );
  });
});

describe("one panel from outside", () => {
  function Pair(props: {
    onResize?: ResizeHandler;
    panelRef?: React.Ref<PanelImperativeHandle>;
  }): React.JSX.Element {
    return (
      <ResizablePanelGroup>
        <ResizablePanel
          collapsedSize="0%"
          collapsible
          defaultSize="40%"
          id="side"
          minSize="20%"
          onResize={props.onResize}
          panelRef={props.panelRef}
        />
        <ResizableHandle />
        <ResizablePanel id="main" />
      </ResizablePanelGroup>
    );
  }

  it("calls onResize on mount and again when the size changes", async () => {
    const onResize = vi.fn();
    const { container } = render(<Pair onResize={onResize} />);
    await measure(container);
    await valueOf();
    await waitFor(() => {
      expect(onResize).toHaveBeenCalledWith(
        { asPercentage: 40, inPixels: 500 },
        "side",
        undefined,
      );
    });
    press(handleAt(), "ArrowRight");
    await waitFor(() => {
      expect(onResize).toHaveBeenLastCalledWith(
        { asPercentage: 45, inPixels: 500 },
        "side",
        { asPercentage: 40, inPixels: 500 },
      );
    });
  });

  it("calls onResize when the panel changes length and its percentage stays", async () => {
    recordResizes();
    const onResize = vi.fn();
    const { container } = render(<Pair onResize={onResize} />);
    await measure(container);
    await valueOf();
    await waitFor(() => {
      expect(onResize).toHaveBeenCalledTimes(1);
    });
    setLength(screen.getByTestId("side"), 300);
    act(() => {
      panelObservers().forEach((observer) => {
        observer.callback([], observer);
      });
    });
    expect(onResize).toHaveBeenCalledTimes(2);
    expect(onResize).toHaveBeenLastCalledWith(
      { asPercentage: 40, inPixels: 300 },
      "side",
      { asPercentage: 40, inPixels: 500 },
    );
  });

  it("measures inPixels in whole pixels, as 4.6.2 does, not by the scaled rectangle", async () => {
    recordResizes();
    const onResize = vi.fn();
    const { container } = render(<Pair onResize={onResize} />);
    await measure(container);
    await valueOf();
    await waitFor(() => {
      expect(onResize).toHaveBeenCalledTimes(1);
    });
    vi.spyOn(
      screen.getByTestId("side"),
      "getBoundingClientRect",
    ).mockReturnValue(rectOf(212.5));
    act(() => {
      panelObservers().forEach((observer) => {
        observer.callback([], observer);
      });
    });
    expect(onResize).toHaveBeenCalledTimes(1);
    setLength(screen.getByTestId("side"), 301);
    act(() => {
      panelObservers().forEach((observer) => {
        observer.callback([], observer);
      });
    });
    expect(onResize).toHaveBeenLastCalledWith(
      { asPercentage: 40, inPixels: 301 },
      "side",
      { asPercentage: 40, inPixels: 500 },
    );
  });

  it("does not call onResize again when the observer fires and nothing changed", async () => {
    recordResizes();
    const onResize = vi.fn();
    const { container } = render(<Pair onResize={onResize} />);
    await measure(container);
    await valueOf();
    await waitFor(() => {
      expect(onResize).toHaveBeenCalledTimes(1);
    });
    act(() => {
      panelObservers().forEach((observer) => {
        observer.callback([], observer);
      });
    });
    expect(onResize).toHaveBeenCalledTimes(1);
  });

  it("stops watching the panels when the group goes", async () => {
    recordResizes();
    const { container, unmount } = render(<Pair onResize={vi.fn()} />);
    await measure(container);
    await valueOf();
    expect(panelObservers().length).toBeGreaterThan(0);
    unmount();
    panelObservers().forEach((observer) => {
      expect(observer.disconnect).toHaveBeenCalled();
    });
  });

  it("collapses, expands and resizes through panelRef", async () => {
    const panelRef = React.createRef<PanelImperativeHandle>();
    const { container } = render(<Pair panelRef={panelRef} />);
    await measure(container);
    await valueOf();
    expect(panelRef.current?.getSize().asPercentage).toBe(40);
    expect(panelRef.current?.isCollapsed()).toBe(false);
    act(() => {
      panelRef.current?.collapse();
    });
    expect(panelRef.current?.isCollapsed()).toBe(true);
    act(() => {
      panelRef.current?.expand();
    });
    expect(panelRef.current?.getSize().asPercentage).toBe(40);
    act(() => {
      panelRef.current?.resize("30%");
    });
    expect(await valueOf()).toBe(30);
    act(() => {
      panelRef.current?.resize(250);
    });
    expect(await valueOf()).toBe(25);
  });
});

describe("the keyboard", () => {
  it("moves a handle 5% for an arrow key", async () => {
    const { container } = render(
      <ResizablePanelGroup>
        <ResizablePanel defaultSize="50%" id="a" />
        <ResizableHandle />
        <ResizablePanel id="b" />
      </ResizablePanelGroup>,
    );
    await measure(container);
    await valueOf();
    press(handleAt(), "ArrowRight");
    expect(await valueOf()).toBe(55);
    press(handleAt(), "ArrowLeft");
    expect(await valueOf()).toBe(50);
  });

  it("moves a handle by the same 5% with Shift, as 4.6.2 does", async () => {
    const { container } = render(
      <ResizablePanelGroup>
        <ResizablePanel defaultSize="50%" id="a" />
        <ResizableHandle />
        <ResizablePanel id="b" />
      </ResizablePanelGroup>,
    );
    await measure(container);
    await valueOf();
    press(handleAt(), "ArrowRight", { shiftKey: true });
    expect(await valueOf()).toBe(55);
  });

  it("moves a handle by largeStep with Shift when you set one", async () => {
    const { container } = render(
      <ResizablePanelGroup largeStep={20}>
        <ResizablePanel defaultSize="50%" id="a" />
        <ResizableHandle />
        <ResizablePanel id="b" />
      </ResizablePanelGroup>,
    );
    await measure(container);
    await valueOf();
    press(handleAt(), "ArrowRight", { shiftKey: true });
    expect(await valueOf()).toBe(70);
  });

  it("moves a handle to the smallest and largest size with Home and End", async () => {
    const { container } = render(
      <ResizablePanelGroup>
        <ResizablePanel defaultSize="50%" id="a" maxSize="80%" minSize="10%" />
        <ResizableHandle />
        <ResizablePanel id="b" />
      </ResizablePanelGroup>,
    );
    await measure(container);
    await valueOf();
    press(handleAt(), "End");
    expect(await valueOf()).toBe(80);
    press(handleAt(), "Home");
    expect(await valueOf()).toBe(10);
  });

  it.each([
    { direction: "vertical" as const },
    { orientation: "vertical" as const },
  ])(
    "moves a vertical handle with the up and down keys only: %o",
    async (axis) => {
      const { container } = render(
        <ResizablePanelGroup {...axis}>
          <ResizablePanel defaultSize="50%" id="a" />
          <ResizableHandle />
          <ResizablePanel id="b" />
        </ResizablePanelGroup>,
      );
      await measure(container);
      await valueOf();
      press(handleAt(), "ArrowRight");
      expect(await valueOf()).toBe(50);
      press(handleAt(), "ArrowDown");
      expect(await valueOf()).toBeGreaterThan(50);
      press(handleAt(), "ArrowUp");
      expect(await valueOf()).toBe(50);
    },
  );

  it("moves focus to the next separator with F6, and back with Shift+F6", async () => {
    const { container } = render(
      <ResizablePanelGroup>
        <ResizablePanel defaultSize="30%" id="a" />
        <ResizableHandle />
        <ResizablePanel defaultSize="30%" id="b" />
        <ResizableHandle disabled />
        <ResizablePanel defaultSize="20%" id="c" />
        <ResizableHandle />
        <ResizablePanel id="d" />
      </ResizablePanelGroup>,
    );
    await measure(container);
    await valueOf();
    const [first, , third] = handles() as [
      HTMLElement,
      HTMLElement,
      HTMLElement,
    ];
    first.focus();
    fireEvent.keyDown(first, { key: "F6" });
    expect(third).toHaveFocus();
    fireEvent.keyDown(third, { key: "F6" });
    expect(first).toHaveFocus();
    fireEvent.keyDown(first, { key: "F6", shiftKey: true });
    expect(third).toHaveFocus();
  });
});

describe("a double click on a handle", () => {
  function Sidebar(props: { disableDoubleClick?: boolean }): React.JSX.Element {
    return (
      <ResizablePanelGroup>
        <ResizablePanel collapsible defaultSize="30%" id="a" minSize="10%" />
        <ResizableHandle disableDoubleClick={props.disableDoubleClick} />
        <ResizablePanel id="b" />
      </ResizablePanelGroup>
    );
  }

  it("resets the panel next to it to its defaultSize, and does not collapse it", async () => {
    const { container } = render(<Sidebar />);
    await measure(container);
    await valueOf();
    await nudge();
    fireEvent.doubleClick(handleAt());
    expect(await valueOf()).toBe(30);
  });

  function Guarded(props: { cancel: boolean }): React.JSX.Element {
    const { cancel } = props;
    return (
      <ResizablePanelGroup>
        <ResizablePanel defaultSize="30%" id="a" />
        <ResizableHandle
          onDoubleClick={(event) => {
            if (cancel) {
              event.preventDefault();
            }
          }}
        />
        <ResizablePanel id="b" />
      </ResizablePanelGroup>
    );
  }

  it("does nothing with disableDoubleClick, not even collapse", async () => {
    const { container } = render(<Sidebar disableDoubleClick />);
    await measure(container);
    await valueOf();
    const moved = await nudge();
    fireEvent.doubleClick(handleAt());
    expect(await valueOf()).toBe(moved);
  });

  it("lets the author's onDoubleClick cancel the reset, and resets without that", async () => {
    const { container, rerender } = render(<Guarded cancel={false} />);
    await measure(container);
    await valueOf();
    await nudge();
    fireEvent.doubleClick(handleAt());
    expect(await valueOf()).toBe(30);
    const moved = await nudge();
    rerender(<Guarded cancel />);
    fireEvent.doubleClick(handleAt());
    expect(await valueOf()).toBe(moved);
  });

  it("counts as a user interaction in onLayoutChanged", async () => {
    const onLayoutChanged = vi.fn();
    const { container } = render(
      <ResizablePanelGroup onLayoutChanged={onLayoutChanged}>
        <ResizablePanel defaultSize="30%" id="a" />
        <ResizableHandle />
        <ResizablePanel id="b" />
      </ResizablePanelGroup>,
    );
    await measure(container);
    await valueOf();
    press(handleAt(), "ArrowRight");
    onLayoutChanged.mockClear();
    fireEvent.doubleClick(handleAt());
    await waitFor(() => {
      expect(onLayoutChanged).toHaveBeenCalledTimes(1);
    });
    expect(onLayoutChanged).toHaveBeenCalledWith(
      { a: 30, b: 70 },
      { isUserInteraction: true, requestedLayout: { a: 30, b: 70 } },
    );
  });
});

describe("a disabled panel", () => {
  function Locked(props: { disabled: boolean }): React.JSX.Element {
    return (
      <ResizablePanelGroup>
        <ResizablePanel defaultSize="50%" id="a" />
        <ResizableHandle />
        <ResizablePanel defaultSize="50%" disabled={props.disabled} id="b" />
      </ResizablePanelGroup>
    );
  }

  it("cannot be resized, directly or by the panel next to it", async () => {
    const { container } = render(<Locked disabled />);
    await measure(container);
    await valueOf();
    press(handleAt(), "ArrowRight");
    expect(await valueOf()).toBe(50);
    expect(handles()[0]).toHaveAttribute("aria-disabled", "true");
  });

  it("can be resized again once it is enabled", async () => {
    const { container, rerender } = render(<Locked disabled />);
    await measure(container);
    await valueOf();
    expect(handles()[0]).toHaveAttribute("aria-disabled", "true");
    rerender(<Locked disabled={false} />);
    await waitFor(() => {
      expect(handles()[0]).not.toHaveAttribute("aria-disabled");
    });
    const before = await valueOf();
    press(handleAt(), "ArrowRight");
    expect(await valueOf()).toBeGreaterThan(before);
  });

  it("locks every handle of a disabled group, until it is enabled", async () => {
    const { container, rerender } = render(
      <ResizablePanelGroup disabled>
        <ResizablePanel defaultSize="50%" id="a" />
        <ResizableHandle />
        <ResizablePanel id="b" />
      </ResizablePanelGroup>,
    );
    await measure(container);
    await valueOf();
    press(handleAt(), "ArrowRight");
    expect(await valueOf()).toBe(50);
    rerender(
      <ResizablePanelGroup>
        <ResizablePanel defaultSize="50%" id="a" />
        <ResizableHandle />
        <ResizablePanel id="b" />
      </ResizablePanelGroup>,
    );
    press(handleAt(), "ArrowRight");
    expect(await valueOf()).toBeGreaterThan(50);
  });
});

describe("the attributes of react-resizable-panels", () => {
  it("marks the group, the panels and the handle", async () => {
    const { container } = render(
      <ResizablePanelGroup id="outer">
        <ResizablePanel defaultSize="50%" id="a" />
        <ResizableHandle id="grip" />
        <ResizablePanel id="b" />
      </ResizablePanelGroup>,
    );
    await measure(container);
    expect(screen.getByTestId("outer")).toHaveAttribute("data-group");
    expect(screen.getByTestId("a")).toHaveAttribute("data-panel");
    expect(screen.getByTestId("grip")).toHaveAttribute("id", "grip");
  });

  it("lets an explicit data-testid win over the id", async () => {
    const { container } = render(
      <ResizablePanelGroup>
        <ResizablePanel data-testid="mine" defaultSize="50%" id="a" />
        <ResizableHandle />
        <ResizablePanel id="b" />
      </ResizablePanelGroup>,
    );
    await measure(container);
    expect(screen.getByTestId("mine")).toHaveAttribute("id", "a");
  });

  it("tells inactive, focus and disabled apart in data-separator", async () => {
    const { container } = render(
      <ResizablePanelGroup>
        <ResizablePanel defaultSize="30%" id="a" />
        <ResizableHandle />
        <ResizablePanel defaultSize="30%" id="b" />
        <ResizableHandle disabled />
        <ResizablePanel id="c" />
      </ResizablePanelGroup>,
    );
    await measure(container);
    await valueOf();
    const [first, second] = handles() as [HTMLElement, HTMLElement];
    expect(first).toHaveAttribute("data-separator", "inactive");
    act(() => {
      first.focus();
    });
    expect(first).toHaveAttribute("data-separator", "focus");
    act(() => {
      first.blur();
    });
    expect(first).toHaveAttribute("data-separator", "inactive");
    expect(second).toHaveAttribute("data-separator", "disabled");
  });

  it("hands the elements to elementRef", async () => {
    const group = React.createRef<HTMLDivElement>();
    const panel = React.createRef<HTMLDivElement>();
    const handle = React.createRef<HTMLDivElement>();
    const { container } = render(
      <ResizablePanelGroup elementRef={group}>
        <ResizablePanel defaultSize="50%" elementRef={panel} id="a" />
        <ResizableHandle elementRef={handle} />
        <ResizablePanel id="b" />
      </ResizablePanelGroup>,
    );
    await measure(container);
    expect(group.current).toBe(container.firstElementChild);
    expect(panel.current).toBe(screen.getByTestId("a"));
    expect(handle.current).toBe(handles()[0]);
  });
});

describe("the props that ui-sdk cannot honour", () => {
  it("takes them without leaking them to the page", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {
      /* The test reads what React would have reported. */
    });
    const { container } = render(
      <ResizablePanelGroup
        disableCursor
        resizeTargetMinimumSize={{ coarse: 40, fine: 20 }}
      >
        <ResizablePanel
          collapsedThreshold="5%"
          collapsible
          defaultSize="50%"
          groupResizeBehavior="preserve-pixel-size"
          id="a"
        />
        <ResizableHandle />
        <ResizablePanel id="b" />
      </ResizablePanelGroup>,
    );
    await measure(container);
    expect(error).not.toHaveBeenCalled();
    expect(container.innerHTML).not.toMatch(
      /collapsedthreshold|groupresizebehavior|disablecursor|resizetargetminimumsize/i,
    );
  });
});
