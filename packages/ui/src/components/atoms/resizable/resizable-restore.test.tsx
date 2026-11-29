import * as React from "react";

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  type GroupImperativeHandle,
  type PanelImperativeHandle,
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
  type ResizeHandler,
} from "./resizable";

const PANEL = '[data-slot="resizable-panel"]';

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

/** jsdom has no layout, so each panel measures `size` px along both axes. */
async function measure(container: HTMLElement, size = 500): Promise<void> {
  container.querySelectorAll(PANEL).forEach((panel) => {
    vi.spyOn(panel, "getBoundingClientRect").mockReturnValue(rectOf(size));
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

  it("reads em as rem", async () => {
    const { container } = render(
      <ResizablePanelGroup>
        <ResizablePanel defaultSize="50%" id="a" minSize="10em" />
        <ResizableHandle />
        <ResizablePanel id="b" />
      </ResizablePanelGroup>,
    );
    await measure(container);
    await valueOf();
    expect(handles()[0]).toHaveAttribute("aria-valuemin", "16");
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
    press(handleAt(), "ArrowRight");
    expect(await valueOf()).toBe(35);
    fireEvent.doubleClick(handleAt());
    expect(await valueOf()).toBe(30);
  });

  it("does nothing with disableDoubleClick, not even collapse", async () => {
    const { container } = render(<Sidebar disableDoubleClick />);
    await measure(container);
    await valueOf();
    press(handleAt(), "ArrowRight");
    fireEvent.doubleClick(handleAt());
    expect(await valueOf()).toBe(35);
  });

  it("still lets the author's onDoubleClick run first, and cancel the reset", async () => {
    const onDoubleClick = vi.fn((event: React.MouseEvent) => {
      event.preventDefault();
    });
    const { container } = render(
      <ResizablePanelGroup>
        <ResizablePanel defaultSize="30%" id="a" />
        <ResizableHandle onDoubleClick={onDoubleClick} />
        <ResizablePanel id="b" />
      </ResizablePanelGroup>,
    );
    await measure(container);
    await valueOf();
    press(handleAt(), "ArrowRight");
    fireEvent.doubleClick(handleAt());
    expect(onDoubleClick).toHaveBeenCalledTimes(1);
    expect(await valueOf()).toBe(35);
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
    rerender(<Locked disabled={false} />);
    await waitFor(() => {
      expect(handles()[0]).not.toHaveAttribute("aria-disabled");
    });
    press(handleAt(), "ArrowRight");
    expect(await valueOf()).toBe(55);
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
