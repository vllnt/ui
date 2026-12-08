import { StrictMode } from "react";

import { act, fireEvent, render, screen } from "@testing-library/react";
import { userEvent } from "storybook/test";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SocialFAB, type SocialFabProps } from "./social-fab";

const FOCUS_RING_CLASSES = [
  "focus-visible:outline-none",
  "focus-visible:ring-2",
  "focus-visible:ring-ring",
  "focus-visible:ring-offset-2",
];

const originalInnerWidth = window.innerWidth;

const labels = {
  close: "Close social actions",
  share: "Share",
};

const actions = [
  { id: "share", label: "Share", onClick: vi.fn() },
  { id: "copy", label: "Copy link", onClick: vi.fn() },
];

const buildShareUrl = (pageUrl: string) =>
  `https://share.example/?url=${pageUrl}`;

const sharePlatforms = [
  { buildUrl: buildShareUrl, key: "example", label: "Example Network" },
];

function setViewportWidth(width: number) {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    value: width,
  });
  act(() => {
    window.dispatchEvent(new Event("resize"));
  });
}

function renderSocialFab(overrides: Partial<SocialFabProps> = {}) {
  return render(
    <SocialFAB
      actions={actions}
      labels={labels}
      mainText="More"
      {...overrides}
    />,
  );
}

function getMainButton(name: string): HTMLElement {
  const buttons = screen.getAllByRole("button", { name });
  const button = buttons.at(-1);
  if (!button) throw new Error(`Expected main button named ${name}`);
  return button;
}

function getFirstButton(name: string): HTMLElement {
  const button = screen.getAllByRole("button", { name }).at(0);
  if (!button) throw new Error(`Expected button named ${name}`);
  return button;
}

/** Presses Tab and returns the text of the element that now has focus. */
async function pressTab(shift = false): Promise<string> {
  await act(async () => {
    await userEvent.tab({ shift });
  });
  return document.activeElement?.textContent ?? "";
}

/**
 * Moves the mouse the way a browser reports it: `mouseout` on the element it
 * leaves and `mouseover` on the one it enters, each naming the other. `null`
 * is outside the page. user-event sends neither `relatedTarget`, so React reads
 * each of its moves as leaving every element at once, and a path from Share to
 * the list through the gap looks the same as a jump out of the FAB.
 */
function movePointer(from: Element | null, to: Element | null): void {
  if (from) fireEvent.mouseOut(from, { relatedTarget: to });
  if (to) fireEvent.mouseOver(to, { relatedTarget: from });
}

/** The nearest element that holds both nodes: the region the pointer crosses between them. */
function getSharedRegion(first: Element, second: Element): Element {
  if (first.contains(second)) return first;
  if (!first.parentElement) {
    throw new Error("Expected the nodes to share an ancestor");
  }
  return getSharedRegion(first.parentElement, second);
}

function renderBetweenButtons(overrides: Partial<SocialFabProps> = {}) {
  return render(
    <>
      <button type="button">Before the FAB</button>
      <SocialFAB
        actions={actions}
        labels={labels}
        mainText="More"
        {...overrides}
      />
      <button type="button">After the FAB</button>
    </>,
  );
}

describe("SocialFAB", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    setViewportWidth(originalInnerWidth);
  });

  it("renders nothing when hidden", () => {
    const { container } = renderSocialFab({ hidden: true });
    expect(container.firstChild).toBeNull();
  });

  it("opens and closes from desktop hover callbacks", () => {
    const onClose = vi.fn();
    const onOpen = vi.fn();
    const { container } = renderSocialFab({ onClose, onOpen });
    const wrapper = container.querySelector(".fixed");
    if (!wrapper) throw new Error("Expected fixed FAB wrapper");
    fireEvent.mouseEnter(wrapper);
    expect(
      screen.getByRole("button", { name: "Close social actions" }),
    ).toHaveAttribute("aria-expanded", "true");
    expect(onOpen).toHaveBeenCalledWith("hover", "desktop");
    fireEvent.mouseLeave(wrapper);
    expect(getMainButton("Share")).toHaveAttribute("aria-expanded", "false");
    expect(onClose).toHaveBeenCalledWith("hover_leave");
  });

  it("closes a hover-opened panel on Escape while the pointer stays (WCAG 1.4.13)", () => {
    const onClose = vi.fn();
    const { container } = renderSocialFab({ onClose });
    const wrapper = container.querySelector(".fixed");
    if (!wrapper) throw new Error("Expected fixed FAB wrapper");
    fireEvent.mouseEnter(wrapper);
    expect(
      screen.getByRole("button", { name: "Close social actions" }),
    ).toHaveAttribute("aria-expanded", "true");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(getMainButton("Share")).toHaveAttribute("aria-expanded", "false");
    expect(onClose).toHaveBeenCalledWith("escape");
  });

  it("uses a mobile backdrop to close expanded actions", () => {
    setViewportWidth(390);
    const onClose = vi.fn();
    const onOpen = vi.fn();
    renderSocialFab({ onClose, onOpen });
    fireEvent.click(getMainButton("Share"));
    expect(
      screen.getByRole("button", { name: "Close social actions" }),
    ).toHaveAttribute("aria-expanded", "true");
    expect(onOpen).toHaveBeenCalledWith("tap", "mobile");
    const backdrop = document.body.querySelector("[aria-hidden='true']");
    if (!backdrop) throw new Error("Expected mobile backdrop");
    fireEvent.click(backdrop);
    expect(getMainButton("Share")).toHaveAttribute("aria-expanded", "false");
    expect(onClose).toHaveBeenCalledWith("backdrop");
  });

  it("opens share platforms on desktop hover and launches selected share URL", () => {
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    const onAction = vi.fn();
    renderSocialFab({
      onAction,
      sharePlatforms: [
        {
          buildUrl: (pageUrl, pageTitle) =>
            `https://share.example/?url=${pageUrl}&title=${pageTitle}`,
          key: "example",
          label: "Example Network",
        },
      ],
    });
    fireEvent.click(getMainButton("Share"));
    fireEvent.mouseEnter(getFirstButton("Share"));
    fireEvent.click(screen.getByRole("button", { name: "Example Network" }));
    expect(onAction).toHaveBeenCalledWith("share");
    expect(open).toHaveBeenCalledWith(
      expect.stringContaining("https://share.example/"),
      "_blank",
      "noopener,noreferrer",
    );
  });
});

describe("SocialFAB focus", () => {
  afterEach(() => {
    setViewportWidth(originalInnerWidth);
  });

  it("shows the --ring focus ring on every button", () => {
    renderSocialFab({ sharePlatforms });
    fireEvent.click(getMainButton("Share"));
    fireEvent.mouseEnter(getFirstButton("Share"));
    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(4);
    buttons.forEach((button) => {
      expect(button).toHaveClass(...FOCUS_RING_CLASSES);
    });
  });

  it("opens the share platforms when the Share button gets keyboard focus", () => {
    const onAction = vi.fn();
    renderSocialFab({ onAction, sharePlatforms });
    fireEvent.click(getMainButton("Share"));
    expect(
      screen.queryByRole("button", { name: "Example Network" }),
    ).not.toBeInTheDocument();
    fireEvent.focus(getFirstButton("Share"));
    expect(
      screen.getByRole("button", { name: "Example Network" }),
    ).toBeInTheDocument();
    expect(onAction).toHaveBeenCalledExactlyOnceWith("share");
  });

  it("reports one share action when hover and then focus open the menu", () => {
    const onAction = vi.fn();
    renderSocialFab({ onAction, sharePlatforms });
    fireEvent.click(getMainButton("Share"));
    fireEvent.mouseEnter(getFirstButton("Share"));
    fireEvent.focus(getFirstButton("Share"));
    expect(onAction).toHaveBeenCalledExactlyOnceWith("share");
  });

  it("reports one share action when focus and then hover open the menu", () => {
    const onAction = vi.fn();
    renderSocialFab({ onAction, sharePlatforms });
    fireEvent.click(getMainButton("Share"));
    fireEvent.focus(getFirstButton("Share"));
    fireEvent.mouseEnter(getFirstButton("Share"));
    expect(onAction).toHaveBeenCalledExactlyOnceWith("share");
  });

  it("keeps the share platforms closed on focus at a mobile width", () => {
    setViewportWidth(390);
    renderSocialFab({ sharePlatforms });
    fireEvent.click(getMainButton("Share"));
    fireEvent.focus(getFirstButton("Share"));
    expect(
      screen.queryByRole("button", { name: "Example Network" }),
    ).not.toBeInTheDocument();
  });

  it("reaches the share platforms in visual order when Tab leaves the Share button", async () => {
    renderSocialFab({
      sharePlatforms: [
        { buildUrl: buildShareUrl, key: "alpha", label: "Example Alpha" },
        { buildUrl: buildShareUrl, key: "beta", label: "Example Beta" },
      ],
    });
    fireEvent.click(getMainButton("Share"));
    expect(await pressTab()).toBe("Share");
    expect(await pressTab()).toBe("Copy link");
    expect(await pressTab()).toBe("Example Alpha");
    expect(await pressTab()).toBe("Example Beta");
  });
});

describe("SocialFAB share button state", () => {
  afterEach(() => {
    setViewportWidth(originalInnerWidth);
  });

  it("reports whether the share platforms are open", () => {
    renderSocialFab({ sharePlatforms });
    fireEvent.click(getMainButton("Share"));
    const share = getFirstButton("Share");
    expect(share).not.toHaveAttribute("aria-haspopup");
    expect(share).toHaveAttribute("aria-expanded", "false");
    fireEvent.focus(share);
    expect(share).toHaveAttribute("aria-expanded", "true");
  });

  it("stays a plain button without share platforms", () => {
    renderSocialFab();
    fireEvent.click(getMainButton("Share"));
    const share = getFirstButton("Share");
    expect(share).not.toHaveAttribute("aria-haspopup");
    expect(share).not.toHaveAttribute("aria-expanded");
  });

  it("stays a plain button at a mobile width, where no menu opens", () => {
    setViewportWidth(390);
    renderSocialFab({ sharePlatforms });
    fireEvent.click(getMainButton("Share"));
    const share = getFirstButton("Share");
    expect(share).not.toHaveAttribute("aria-haspopup");
    expect(share).not.toHaveAttribute("aria-expanded");
  });
});

describe("SocialFAB pointer travel", () => {
  afterEach(() => {
    setViewportWidth(originalInnerWidth);
  });

  it("keeps the share platforms open while the pointer travels from Share to the list", () => {
    const onAction = vi.fn();
    const onClose = vi.fn();
    renderSocialFab({ onAction, onClose, sharePlatforms });
    const main = getMainButton("Share");
    movePointer(null, main);
    const share = getFirstButton("Share");
    movePointer(main, share);
    const platform = screen.getByRole("button", { name: "Example Network" });
    const gap = getSharedRegion(share, platform);
    movePointer(share, gap);
    expect(platform).toBeInTheDocument();
    movePointer(gap, platform);
    expect(platform).toBeInTheDocument();
    expect(share).toHaveAttribute("aria-expanded", "true");
    movePointer(platform, gap);
    movePointer(gap, share);
    expect(platform).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(onAction).toHaveBeenCalledExactlyOnceWith("share");
  });

  it("closes the panel and the share platforms when the pointer leaves the FAB", () => {
    const onClose = vi.fn();
    renderSocialFab({ onClose, sharePlatforms });
    const main = getMainButton("Share");
    movePointer(null, main);
    const share = getFirstButton("Share");
    movePointer(main, share);
    const platform = screen.getByRole("button", { name: "Example Network" });
    movePointer(share, platform);
    movePointer(platform, null);
    expect(onClose).toHaveBeenCalledWith("hover_leave");
    expect(getMainButton("Share")).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.queryByRole("button", { name: "Example Network" }),
    ).not.toBeInTheDocument();
  });
});

describe("SocialFAB focus leaving", () => {
  afterEach(() => {
    setViewportWidth(originalInnerWidth);
  });

  it("closes the panel and the share platforms when Tab moves focus out of the FAB", async () => {
    const onAction = vi.fn();
    const onClose = vi.fn();
    renderBetweenButtons({ onAction, onClose, sharePlatforms });
    fireEvent.click(getMainButton("Share"));
    expect(await pressTab()).toBe("Before the FAB");
    expect(await pressTab()).toBe("Share");
    expect(await pressTab()).toBe("Copy link");
    expect(await pressTab()).toBe("Example Network");
    expect(await pressTab()).toBe("More");
    expect(
      screen.getByRole("button", { name: "Close social actions" }),
    ).toHaveAttribute("aria-expanded", "true");
    expect(onClose).not.toHaveBeenCalled();
    expect(await pressTab()).toBe("After the FAB");
    expect(getMainButton("Share")).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.queryByRole("button", { name: "Example Network" }),
    ).not.toBeInTheDocument();
    expect(onClose).toHaveBeenCalledExactlyOnceWith("blur");
    expect(onAction).toHaveBeenCalledExactlyOnceWith("share");
  });

  it("closes when Shift+Tab moves focus back out of the FAB", async () => {
    const onClose = vi.fn();
    renderBetweenButtons({ onClose, sharePlatforms });
    fireEvent.click(getMainButton("Share"));
    expect(await pressTab()).toBe("Before the FAB");
    expect(await pressTab()).toBe("Share");
    expect(await pressTab(true)).toBe("Before the FAB");
    expect(getMainButton("Share")).toHaveAttribute("aria-expanded", "false");
    expect(onClose).toHaveBeenCalledExactlyOnceWith("blur");
  });

  it("still closes on Escape, once, while focus is inside the FAB", async () => {
    const onClose = vi.fn();
    renderBetweenButtons({ onClose, sharePlatforms });
    fireEvent.click(getMainButton("Share"));
    await pressTab();
    expect(await pressTab()).toBe("Share");
    expect(
      screen.getByRole("button", { name: "Example Network" }),
    ).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(getMainButton("Share")).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.queryByRole("button", { name: "Example Network" }),
    ).not.toBeInTheDocument();
    expect(onClose).toHaveBeenCalledExactlyOnceWith("escape");
  });

  it("reports no close when focus leaves a FAB that was never opened", async () => {
    const onClose = vi.fn();
    renderBetweenButtons({ onClose, sharePlatforms });
    act(() => {
      getMainButton("Share").focus();
    });
    expect(await pressTab()).toBe("After the FAB");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("leaves the mobile panel open when focus moves out of the FAB", async () => {
    setViewportWidth(390);
    const onClose = vi.fn();
    renderBetweenButtons({ onClose, sharePlatforms });
    fireEvent.click(getMainButton("Share"));
    act(() => {
      screen.getByRole("button", { name: "Close social actions" }).focus();
    });
    expect(await pressTab()).toBe("After the FAB");
    expect(
      screen.getByRole("button", { name: "Close social actions" }),
    ).toHaveAttribute("aria-expanded", "true");
    expect(onClose).not.toHaveBeenCalled();
  });
});

/**
 * A mouse press on a button in Safari or macOS Firefox: the pointer goes down
 * and the focused element blurs with nothing receiving focus. Chromium moves
 * focus onto the pressed button, so a test has to blur by hand.
 */
function pressWithoutTakingFocus(button: Element): void {
  fireEvent.pointerDown(button);
  act(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  });
}

function focusCopyLinkOfOpenFab(onClose: () => void): HTMLElement {
  renderBetweenButtons({
    actions: [{ id: "copy", label: "Copy link", onClick: vi.fn() }],
    onClose,
  });
  fireEvent.click(getMainButton("Share"));
  const copyLink = getFirstButton("Copy link");
  act(() => {
    copyLink.focus();
  });
  return copyLink;
}

describe("SocialFAB mouse press inside the FAB", () => {
  it("stays open while a press that moves focus to nothing is held", () => {
    const onClose = vi.fn();
    const copyLink = focusCopyLinkOfOpenFab(onClose);
    pressWithoutTakingFocus(copyLink);
    expect(document.body).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();
    expect(copyLink.closest("[inert]")).toBeNull();
    expect(
      screen.getByRole("button", { name: "Close social actions" }),
    ).toHaveAttribute("aria-expanded", "true");
  });

  it.each(["pointerUp", "pointerCancel"] as const)(
    "closes on a focus loss after the press ends with %s outside the FAB",
    (end) => {
      const onClose = vi.fn();
      const copyLink = focusCopyLinkOfOpenFab(onClose);
      pressWithoutTakingFocus(copyLink);
      fireEvent[end](document.body);
      act(() => {
        copyLink.focus();
      });
      act(() => {
        copyLink.blur();
      });
      expect(getMainButton("Share")).toHaveAttribute("aria-expanded", "false");
      expect(onClose).toHaveBeenCalledExactlyOnceWith("blur");
    },
  );

  it("closes when Tab moves focus to another element during a press", async () => {
    const onClose = vi.fn();
    renderBetweenButtons({ onClose });
    fireEvent.click(getMainButton("Share"));
    const toggle = screen.getByRole("button", { name: "Close social actions" });
    act(() => {
      toggle.focus();
    });
    fireEvent.pointerDown(toggle);
    expect(await pressTab()).toBe("After the FAB");
    expect(onClose).toHaveBeenCalledExactlyOnceWith("blur");
  });

  it("keeps the press active when another pointer is pressed and released", () => {
    const onClose = vi.fn();
    const copyLink = focusCopyLinkOfOpenFab(onClose);
    const mouse = { pointerId: 1, pointerType: "mouse" };
    const touch = { pointerId: 2, pointerType: "touch" };

    fireEvent.pointerDown(copyLink, mouse);
    fireEvent.pointerDown(copyLink, touch);
    fireEvent.pointerUp(document.body, touch);
    act(() => {
      copyLink.blur();
    });
    expect(onClose).not.toHaveBeenCalled();

    act(() => {
      copyLink.focus();
    });
    fireEvent.pointerUp(document.body, mouse);
    act(() => {
      copyLink.blur();
    });
    expect(onClose).toHaveBeenCalledExactlyOnceWith("blur");
  });

  it("removes document pointer listeners after release, cancel and unmount in StrictMode", () => {
    const added = vi.spyOn(document, "addEventListener");
    const removed = vi.spyOn(document, "removeEventListener");
    const activeListeners = () =>
      added.mock.calls.filter(
        ([type, listener, options]) =>
          (type === "pointerup" || type === "pointercancel") &&
          !(typeof options === "object" && options.signal?.aborted) &&
          !removed.mock.calls.some(
            ([removedType, removedListener]) =>
              removedType === type && removedListener === listener,
          ),
      );

    try {
      const { unmount } = render(
        <StrictMode>
          <SocialFAB actions={actions} labels={labels} />
        </StrictMode>,
      );
      const main = getMainButton("Share");
      const pointer = { pointerId: 1, pointerType: "touch" };
      fireEvent.pointerDown(main, pointer);
      expect(activeListeners()).toHaveLength(2);
      fireEvent.pointerUp(document.body, pointer);
      expect(activeListeners()).toHaveLength(0);

      fireEvent.pointerDown(main, pointer);
      expect(activeListeners()).toHaveLength(2);
      fireEvent.pointerCancel(document.body, pointer);
      expect(activeListeners()).toHaveLength(0);

      fireEvent.pointerDown(main, pointer);
      expect(activeListeners()).toHaveLength(2);
      unmount();
      expect(activeListeners()).toHaveLength(0);
    } finally {
      added.mockRestore();
      removed.mockRestore();
    }
  });
});
