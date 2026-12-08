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
async function pressTab(): Promise<string> {
  await act(async () => {
    await userEvent.tab();
  });
  return document.activeElement?.textContent ?? "";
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
    expect(share).toHaveAttribute("aria-haspopup", "true");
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
