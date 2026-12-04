import { createRef } from "react";

import { act, fireEvent, render, screen } from "@testing-library/react";
import type * as SdkTooltip from "@ui-sdk/react/tooltip";
import { createTooltipController } from "@ui-sdk/react/tooltip";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./tooltip";

vi.mock("@ui-sdk/react/tooltip", async (importOriginal) => {
  const actual = await importOriginal<typeof SdkTooltip>();
  return {
    ...actual,
    createTooltipController: vi.fn(actual.createTooltipController),
  };
});

describe("Tooltip", () => {
  it("renders the trigger by default", () => {
    render(
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger>Hover me</TooltipTrigger>
          <TooltipContent>Tip body</TooltipContent>
        </Tooltip>
      </TooltipProvider>,
    );
    expect(screen.getByText("Hover me")).toBeInTheDocument();
  });

  it("renders the content when defaultOpen is true", () => {
    render(
      <TooltipProvider>
        <Tooltip defaultOpen>
          <TooltipTrigger>Trigger</TooltipTrigger>
          <TooltipContent>Open content</TooltipContent>
        </Tooltip>
      </TooltipProvider>,
    );
    expect(screen.getAllByText("Open content").length).toBeGreaterThan(0);
  });

  it("merges the className prop on the content", () => {
    render(
      <TooltipProvider>
        <Tooltip defaultOpen>
          <TooltipTrigger>Trigger</TooltipTrigger>
          <TooltipContent className="extra">Body</TooltipContent>
        </Tooltip>
      </TooltipProvider>,
    );
    const node = screen.getAllByText("Body")[0];
    expect(node).toHaveClass("extra");
  });

  it("emits the Radix data-state values on the trigger and the content", () => {
    render(
      <Tooltip defaultOpen>
        <TooltipTrigger>Trigger</TooltipTrigger>
        <TooltipContent>Body</TooltipContent>
      </Tooltip>,
    );
    expect(screen.getByText("Body")).toHaveAttribute(
      "data-state",
      "delayed-open",
    );
    expect(screen.getByText("Trigger")).toHaveAttribute(
      "data-state",
      "delayed-open",
    );
  });

  it("renders the child as the trigger with asChild", () => {
    render(
      <Tooltip>
        <TooltipTrigger asChild>
          <a href="#docs">Docs</a>
        </TooltipTrigger>
        <TooltipContent>Body</TooltipContent>
      </Tooltip>,
    );
    const link = screen.getByRole("link", { name: "Docs" });
    expect(link).toHaveAttribute("data-slot", "tooltip-trigger");
    expect(link).toHaveAttribute("data-state", "closed");
  });

  it("forwards the ref to the content", () => {
    const ref = { current: null as HTMLDivElement | null };
    render(
      <Tooltip defaultOpen>
        <TooltipTrigger>Trigger</TooltipTrigger>
        <TooltipContent ref={ref}>Body</TooltipContent>
      </Tooltip>,
    );
    expect(ref.current).toBe(screen.getByText("Body"));
  });
});

const hover = (element: HTMLElement) => {
  fireEvent.pointerEnter(element, { pointerType: "mouse" });
  fireEvent.pointerMove(element, { pointerType: "mouse" });
};

const advance = (milliseconds: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  });

describe("Tooltip delay", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("opens after the provider's delayDuration", async () => {
    vi.useFakeTimers();
    render(
      <TooltipProvider delayDuration={300}>
        <Tooltip>
          <TooltipTrigger>Hover me</TooltipTrigger>
          <TooltipContent>Tip</TooltipContent>
        </Tooltip>
      </TooltipProvider>,
    );
    hover(screen.getByText("Hover me"));
    await advance(299);
    expect(screen.queryByText("Tip")).toBeNull();
    await advance(2);
    expect(screen.getByText("Tip")).toHaveAttribute(
      "data-state",
      "delayed-open",
    );
  });

  it("lets the tooltip's own delayDuration win over the provider's", async () => {
    vi.useFakeTimers();
    render(
      <TooltipProvider delayDuration={1000}>
        <Tooltip delayDuration={100}>
          <TooltipTrigger>Hover me</TooltipTrigger>
          <TooltipContent>Tip</TooltipContent>
        </Tooltip>
      </TooltipProvider>,
    );
    hover(screen.getByText("Hover me"));
    await advance(101);
    expect(screen.getByText("Tip")).toHaveAttribute(
      "data-state",
      "delayed-open",
    );
  });

  it("waits 700 ms by default, like Radix", async () => {
    vi.useFakeTimers();
    render(
      <Tooltip>
        <TooltipTrigger>Hover me</TooltipTrigger>
        <TooltipContent>Tip</TooltipContent>
      </Tooltip>,
    );
    hover(screen.getByText("Hover me"));
    await advance(699);
    expect(screen.queryByText("Tip")).toBeNull();
    await advance(2);
    expect(screen.getByText("Tip")).toHaveAttribute(
      "data-state",
      "delayed-open",
    );
  });

  it("opens the next tooltip at once with instant-open", async () => {
    vi.useFakeTimers();
    render(
      <>
        <Tooltip>
          <TooltipTrigger>First</TooltipTrigger>
          <TooltipContent>First tip</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger>Second</TooltipTrigger>
          <TooltipContent>Second tip</TooltipContent>
        </Tooltip>
      </>,
    );
    hover(screen.getByText("First"));
    await advance(701);
    fireEvent.pointerLeave(screen.getByText("First"), { pointerType: "mouse" });
    hover(screen.getByText("Second"));
    await advance(1);
    expect(screen.getByText("Second tip")).toHaveAttribute(
      "data-state",
      "instant-open",
    );
  });
});

describe("Tooltip dismissal handlers", () => {
  const renderOpen = (
    handlers: React.ComponentProps<typeof TooltipContent>,
  ) => {
    const onOpenChange = vi.fn();
    render(
      <TooltipProvider>
        <Tooltip defaultOpen onOpenChange={onOpenChange}>
          <TooltipTrigger>Trigger</TooltipTrigger>
          <TooltipContent {...handlers}>Tip body</TooltipContent>
        </Tooltip>
      </TooltipProvider>,
    );
    return onOpenChange;
  };

  it("keeps the tooltip open when onEscapeKeyDown prevents the default", () => {
    const onEscapeKeyDown = vi.fn((event: KeyboardEvent) => {
      event.preventDefault();
    });
    const onOpenChange = renderOpen({ onEscapeKeyDown });
    fireEvent.keyDown(screen.getByText("Trigger"), { key: "Escape" });
    expect(onEscapeKeyDown).toHaveBeenCalledTimes(1);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("closes on Escape when onEscapeKeyDown leaves the default alone", () => {
    const onEscapeKeyDown = vi.fn();
    const onOpenChange = renderOpen({ onEscapeKeyDown });
    fireEvent.keyDown(screen.getByText("Trigger"), { key: "Escape" });
    expect(onEscapeKeyDown).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything());
  });

  it("accepts forceMount without putting it on the element", () => {
    render(
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger>Trigger</TooltipTrigger>
          <TooltipContent forceMount>Tip body</TooltipContent>
        </Tooltip>
      </TooltipProvider>,
    );
    expect(screen.getByText("Tip body")).not.toHaveAttribute("forcemount");
  });
});

/**
 * Opens the tooltip by hovering, then leaves the trigger at a point between
 * the trigger and the tooltip: where the pointer is on its way onto it.
 */
async function leaveTowardsTooltip(ui: React.ReactElement) {
  vi.useFakeTimers();
  render(ui);
  const trigger = screen.getByText("Hover me");
  trigger.getBoundingClientRect = () =>
    DOMRect.fromRect({ height: 20, width: 50, x: 100, y: 100 });
  hover(trigger);
  await advance(701);
  screen.getByText("Tip").getBoundingClientRect = () =>
    DOMRect.fromRect({ height: 40, width: 80, x: 100, y: 128 });
  fireEvent.pointerLeave(trigger, {
    clientX: 120,
    clientY: 124,
    pointerType: "mouse",
  });
  await advance(1);
}

describe("Tooltip disableHoverableContent", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  const tooltip = (props: React.ComponentProps<typeof Tooltip> = {}) => (
    <Tooltip {...props}>
      <TooltipTrigger>Hover me</TooltipTrigger>
      <TooltipContent>Tip</TooltipContent>
    </Tooltip>
  );

  it("keeps the tooltip open while the pointer is on its way onto it by default", async () => {
    await leaveTowardsTooltip(tooltip());

    expect(screen.getByText("Tip")).not.toHaveAttribute("data-state", "closed");
  });

  it("closes the tooltip the moment the pointer leaves the trigger", async () => {
    await leaveTowardsTooltip(tooltip({ disableHoverableContent: true }));

    expect(screen.queryByText("Tip")).toBeNull();
  });

  it("takes the provider's setting", async () => {
    await leaveTowardsTooltip(
      <TooltipProvider disableHoverableContent>{tooltip()}</TooltipProvider>,
    );
    expect(screen.queryByText("Tip")).toBeNull();
  });

  it("lets a tooltip turn the provider's setting off", async () => {
    await leaveTowardsTooltip(
      <TooltipProvider disableHoverableContent>
        {tooltip({ disableHoverableContent: false })}
      </TooltipProvider>,
    );
    expect(screen.getByText("Tip")).not.toHaveAttribute("data-state", "closed");
  });
});

describe("Tooltip controllers", () => {
  beforeEach(() => {
    vi.mocked(createTooltipController).mockClear();
  });

  const tooltip = (
    props: React.ComponentProps<typeof Tooltip> = {},
    label = "Hover me",
  ) => (
    <Tooltip {...props}>
      <TooltipTrigger>{label}</TooltipTrigger>
      <TooltipContent>Tip</TooltipContent>
    </Tooltip>
  );

  it("creates none for tooltips that keep their content hoverable", () => {
    render(
      <TooltipProvider>
        {tooltip({}, "One")}
        {tooltip({}, "Two")}
      </TooltipProvider>,
    );

    expect(createTooltipController).not.toHaveBeenCalled();
  });

  it("creates one only for each tooltip that closes the moment the pointer leaves", () => {
    render(
      <TooltipProvider disableHoverableContent>
        {tooltip({}, "Closes")}
        {tooltip({ disableHoverableContent: false }, "Stays")}
      </TooltipProvider>,
    );

    expect(createTooltipController).toHaveBeenCalledTimes(1);
  });

  it("keeps the controller it made when the tooltip renders again", () => {
    const view = render(tooltip({ disableHoverableContent: true }));

    view.rerender(tooltip({ disableHoverableContent: true }));

    expect(createTooltipController).toHaveBeenCalledTimes(1);
  });

  it("creates none for a tooltip that is given a controller", () => {
    const own = createTooltipController();
    vi.mocked(createTooltipController).mockClear();

    render(tooltip({ controller: own, disableHoverableContent: true }));

    expect(createTooltipController).not.toHaveBeenCalled();
  });
});

/**
 * A browser with the Popover API renders a popup in place, in the top layer.
 * jsdom has none, and ui-sdk then moves the popup to `document.body`, which a
 * server render cannot do. Stand in for the two methods so the tests take the
 * path a real browser takes.
 */
const POPOVER_METHOD = {
  configurable: true,
  value: (): undefined => undefined,
  writable: true,
};

describe("Tooltip content while closed", () => {
  beforeAll(() => {
    Object.defineProperties(HTMLElement.prototype, {
      hidePopover: POPOVER_METHOD,
      showPopover: POPOVER_METHOD,
    });
  });

  afterAll(() => {
    Reflect.deleteProperty(HTMLElement.prototype, "hidePopover");
    Reflect.deleteProperty(HTMLElement.prototype, "showPopover");
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const tooltip = (props: React.ComponentProps<typeof TooltipContent> = {}) => (
    <Tooltip>
      <TooltipTrigger>Copy</TooltipTrigger>
      <TooltipContent {...props}>Tip body</TooltipContent>
    </Tooltip>
  );

  /** Renders the tooltip on fake timers and waits for it to open. */
  const open = async () => {
    vi.useFakeTimers();
    render(tooltip());
    hover(screen.getByText("Copy"));
    await advance(701);
  };

  it("keeps the content out of the page, like Radix", () => {
    render(tooltip());

    expect(screen.queryAllByText("Tip body")).toHaveLength(0);
    expect(screen.queryByRole("tooltip", { hidden: true })).toBeNull();
  });

  it("hydrates a tooltip inside a paragraph without an error", async () => {
    const markup = renderToString(<p>Text {tooltip()}</p>);
    const container = document.createElement("div");
    container.innerHTML = markup;
    document.body.append(container);
    const onRecoverableError = vi.fn();
    let root: ReturnType<typeof hydrateRoot> | undefined;

    try {
      await act(async () => {
        root = hydrateRoot(container, <p>Text {tooltip()}</p>, {
          onRecoverableError,
        });
      });

      expect(onRecoverableError).not.toHaveBeenCalled();
    } finally {
      root?.unmount();
      container.remove();
    }
  });

  it("mounts the content when the tooltip opens", async () => {
    vi.useFakeTimers();
    render(tooltip());

    hover(screen.getByText("Copy"));
    await advance(701);

    expect(screen.getByRole("tooltip")).toHaveTextContent("Tip body");
    expect(screen.getByRole("tooltip")).toBeVisible();
  });

  it("unmounts the content again when the tooltip closes", async () => {
    vi.useFakeTimers();
    render(tooltip());
    hover(screen.getByText("Copy"));
    await advance(701);

    fireEvent.keyDown(screen.getByText("Copy"), { key: "Escape" });
    await advance(1);

    expect(screen.queryAllByText("Tip body")).toHaveLength(0);
  });

  describe("exit", () => {
    const GET_ANIMATIONS = Object.getOwnPropertyDescriptor(
      Element.prototype,
      "getAnimations",
    );

    /** Makes every element report one running animation that ends after `duration` ms. */
    const animateFor = (duration: number) => {
      Object.defineProperty(Element.prototype, "getAnimations", {
        configurable: true,
        value(this: Element) {
          return [
            {
              effect: {
                getComputedTiming: () => ({
                  endTime: duration,
                  localTime: 0,
                }),
                target: this,
              },
              finished: new Promise<void>((resolve) => {
                setTimeout(resolve, duration);
              }),
            },
          ];
        },
      });
    };

    afterEach(() => {
      if (GET_ANIMATIONS) {
        Object.defineProperty(
          Element.prototype,
          "getAnimations",
          GET_ANIMATIONS,
        );
      }
    });

    it("stays in the page, closed, while its exit animation runs", async () => {
      await open();
      animateFor(150);

      fireEvent.keyDown(screen.getByText("Copy"), { key: "Escape" });
      await advance(50);

      const body = screen.getByText("Tip body");
      expect(body).toHaveAttribute("data-state", "closed");
      expect(body).toHaveAttribute("data-ending-style");
    });

    it("leaves the page when its exit animation ends", async () => {
      await open();
      animateFor(150);

      fireEvent.keyDown(screen.getByText("Copy"), { key: "Escape" });
      await advance(50);
      expect(screen.queryAllByText("Tip body")).toHaveLength(1);
      await advance(150);

      expect(screen.queryAllByText("Tip body")).toHaveLength(0);
    });

    it("leaves the page at once when nothing animates", async () => {
      await open();

      fireEvent.keyDown(screen.getByText("Copy"), { key: "Escape" });

      expect(screen.queryAllByText("Tip body")).toHaveLength(0);
    });

    it("leaves the page without waiting when the animation lasts 0 ms", async () => {
      await open();
      animateFor(0);

      fireEvent.keyDown(screen.getByText("Copy"), { key: "Escape" });
      await advance(1);

      expect(screen.queryAllByText("Tip body")).toHaveLength(0);
    });

    it("stays when the tooltip opens again during its exit", async () => {
      await open();
      animateFor(150);
      fireEvent.keyDown(screen.getByText("Copy"), { key: "Escape" });
      await advance(50);

      hover(screen.getByText("Copy"));
      await advance(701);

      expect(screen.getByRole("tooltip")).toHaveAttribute(
        "data-state",
        "instant-open",
      );
      await advance(300);
      expect(screen.getByRole("tooltip")).toBeVisible();
    });
  });

  it("keeps the content mounted and hidden with forceMount", () => {
    render(tooltip({ forceMount: true }));

    expect(screen.getByText("Tip body")).not.toBeVisible();
    expect(screen.getByText("Tip body")).toHaveAttribute(
      "data-state",
      "closed",
    );
  });
});

describe("TooltipArrow", () => {
  it("renders a hidden arrow inside the content and merges className", () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <Tooltip defaultOpen>
        <TooltipTrigger>Trigger</TooltipTrigger>
        <TooltipContent>
          <TooltipArrow className="fill-tip" ref={ref} />
          Body
        </TooltipContent>
      </Tooltip>,
    );
    const content = screen.getByText("Body");
    const arrow = content.querySelector('[data-slot="tooltip-arrow"]');
    expect(arrow).toBe(ref.current);
    expect(arrow).toHaveAttribute("aria-hidden", "true");
    expect(arrow).toHaveClass("rotate-45", "fill-tip");
  });

  it("lets the content stop clipping once it holds an arrow", () => {
    const holdsArrow = ':has(> [data-slot="tooltip-arrow"])';
    render(
      <>
        <Tooltip defaultOpen>
          <TooltipTrigger>With</TooltipTrigger>
          <TooltipContent>
            <TooltipArrow />
            With arrow
          </TooltipContent>
        </Tooltip>
        <Tooltip defaultOpen>
          <TooltipTrigger>Without</TooltipTrigger>
          <TooltipContent>Without arrow</TooltipContent>
        </Tooltip>
      </>,
    );
    const withArrow = screen.getByText("With arrow");
    const withoutArrow = screen.getByText("Without arrow");
    expect(withArrow).toHaveClass(
      "overflow-hidden",
      "has-[>[data-slot=tooltip-arrow]]:overflow-visible",
    );
    expect(withoutArrow).toHaveClass(
      "overflow-hidden",
      "has-[>[data-slot=tooltip-arrow]]:overflow-visible",
    );
    // The overflow-visible rule applies where this selector matches.
    expect(withArrow.matches(holdsArrow)).toBe(true);
    expect(withoutArrow.matches(holdsArrow)).toBe(false);
  });
});

/** A closed tooltip renders no content, so a closed one leaves no text in the page. */
describe("Tooltip closeDelay", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  const openThenLeave = async (closeDelay?: number) => {
    vi.useFakeTimers();
    render(
      <Tooltip closeDelay={closeDelay} delayDuration={0}>
        <TooltipTrigger>Hover me</TooltipTrigger>
        <TooltipContent>Tip</TooltipContent>
      </Tooltip>,
    );
    const trigger = screen.getByText("Hover me");
    hover(trigger);
    await advance(1);
    expect(screen.getByText("Tip")).not.toHaveAttribute("data-state", "closed");
    // Far from the trigger and the tooltip, so it leaves the hover bridge.
    fireEvent.pointerLeave(trigger, {
      clientX: 500,
      clientY: 500,
      pointerType: "mouse",
    });
  };

  it("stays open for closeDelay after the pointer leaves", async () => {
    await openThenLeave(200);
    await advance(150);
    expect(screen.getByText("Tip")).not.toHaveAttribute("data-state", "closed");
    await advance(100);
    expect(screen.queryByText("Tip")).toBeNull();
  });

  it("closes at once by default", async () => {
    await openThenLeave();
    await advance(1);
    expect(screen.queryByText("Tip")).toBeNull();
  });
});

describe("Tooltip toggleable", () => {
  it("opens and closes on a press of the trigger", () => {
    render(
      <Tooltip toggleable>
        <TooltipTrigger aria-label="About storage">i</TooltipTrigger>
        <TooltipContent>Storage tip</TooltipContent>
      </Tooltip>,
    );
    const trigger = screen.getByRole("button", { name: "About storage" });
    fireEvent.click(trigger);
    expect(screen.getByText("Storage tip")).not.toHaveAttribute(
      "data-state",
      "closed",
    );
    fireEvent.click(trigger);
    expect(screen.queryByText("Storage tip")).toBeNull();
  });

  it("opens and closes on taps inside a provider that disables hoverable content", () => {
    render(
      <TooltipProvider disableHoverableContent>
        <Tooltip toggleable>
          <TooltipTrigger aria-label="About storage">i</TooltipTrigger>
          <TooltipContent>Storage tip</TooltipContent>
        </Tooltip>
      </TooltipProvider>,
    );
    const trigger = screen.getByRole("button", { name: "About storage" });
    const tap = () => {
      fireEvent.pointerDown(trigger, { pointerType: "touch" });
      fireEvent.pointerUp(trigger, { pointerType: "touch" });
      fireEvent.pointerLeave(trigger, { pointerType: "touch" });
      fireEvent.click(trigger);
    };
    tap();
    expect(screen.getByText("Storage tip")).not.toHaveAttribute(
      "data-state",
      "closed",
    );
    tap();
    expect(screen.queryByText("Storage tip")).toBeNull();
    tap();
    expect(screen.getByText("Storage tip")).not.toHaveAttribute(
      "data-state",
      "closed",
    );
  });

  it("closes on Escape after a press opened it", () => {
    render(
      <Tooltip toggleable>
        <TooltipTrigger aria-label="About storage">i</TooltipTrigger>
        <TooltipContent>Storage tip</TooltipContent>
      </Tooltip>,
    );
    const trigger = screen.getByRole("button", { name: "About storage" });
    fireEvent.click(trigger);
    expect(screen.getByText("Storage tip")).toBeInTheDocument();
    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: "Escape",
    });
    expect(screen.queryByText("Storage tip")).toBeNull();
  });

  it("closes on a press outside after a press opened it", () => {
    render(
      <div>
        <Tooltip toggleable>
          <TooltipTrigger aria-label="About storage">i</TooltipTrigger>
          <TooltipContent>Storage tip</TooltipContent>
        </Tooltip>
        <p>Elsewhere</p>
      </div>,
    );
    fireEvent.click(screen.getByRole("button", { name: "About storage" }));
    expect(screen.getByText("Storage tip")).toBeInTheDocument();
    const outside = screen.getByText("Elsewhere");
    fireEvent.pointerDown(outside);
    fireEvent.mouseDown(outside);
    fireEvent.click(outside);
    expect(screen.queryByText("Storage tip")).toBeNull();
  });

  it("stays closed on a press by default", () => {
    render(
      <Tooltip>
        <TooltipTrigger>Trigger</TooltipTrigger>
        <TooltipContent>Tip</TooltipContent>
      </Tooltip>,
    );
    fireEvent.click(screen.getByText("Trigger"));
    expect(screen.queryByText("Tip")).toBeNull();
  });
});
