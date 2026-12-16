import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { stubMatchMedia } from "../../../__tests__/stub-match-media";
import { FOCUS_RING } from "../../../lib/focus-ring";

import type { SiteHeaderProps } from "./nav-parts";
import {
  filterNetworkGroups,
  NetworkGroups,
  type SiteNetwork,
} from "./network-list";
import { SiteHeader } from "./site-header";

const LABELS = {
  close: "Close menu",
  home: "Acme home",
  menu: "Menu",
  open: "Open menu",
  primary: "Primary",
};

const GROUPS: SiteNetwork["groups"] = [
  {
    id: "current",
    items: [{ current: true, href: "https://docs.example.com", label: "Docs" }],
  },
  {
    heading: "Products",
    id: "products",
    items: [
      { current: false, href: "https://app.example.com", label: "App" },
      { current: false, href: "https://cafe.example.com", label: "Café" },
    ],
  },
];

const SEARCH = {
  empty: (query: string) => `No site matches “${query}”`,
  label: "Search sites",
};

const SHEET: SiteNetwork = {
  fullScreenBelow: 768,
  groups: GROUPS,
  label: "Acme network",
  labels: { close: "Close sites" },
  search: SEARCH,
};

function renderHeader(props: Partial<SiteHeaderProps> = {}) {
  return render(
    <SiteHeader
      brand="Acme"
      homeHref="/"
      items={[]}
      labels={LABELS}
      network={SHEET}
      {...props}
    />,
  );
}

function title(): HTMLElement {
  return screen.getByRole("button", { name: /Acme network/ });
}

function openSwitcher(): HTMLElement {
  const trigger = title();
  trigger.focus();
  fireEvent.click(trigger);
  return trigger;
}

beforeEach(() => {
  // Every width query says no: the viewport is below the breakpoint.
  stubMatchMedia(false);
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.style.overflow = "";
});

describe("filterNetworkGroups", () => {
  it("matches the label ignoring case, accents and outer spaces", () => {
    const groups = filterNetworkGroups(GROUPS, "  CAFE ");
    expect(groups.map((group) => group.id)).toEqual(["products"]);
    expect(groups[0]?.items.map((item) => item.label)).toEqual(["Café"]);
  });

  it("finds an accented query in a plain label", () => {
    expect(
      filterNetworkGroups(GROUPS, "Dócs").flatMap((group) => group.items),
    ).toHaveLength(1);
  });

  it("keeps every group for a blank query and drops them all for no match", () => {
    expect(filterNetworkGroups(GROUPS, "   ")).toBe(GROUPS);
    expect(filterNetworkGroups(GROUPS, "zzz")).toEqual([]);
  });
});

describe("NetworkSwitcher below fullScreenBelow", () => {
  it("gives the title, the sheet's Close control and search the keyboard focus ring", () => {
    renderHeader();
    expect(openSwitcher()).toHaveClass(FOCUS_RING);
    expect(screen.getByRole("button", { name: "Close sites" })).toHaveClass(
      FOCUS_RING,
    );
    expect(screen.getByRole("searchbox", { name: "Search sites" })).toHaveClass(
      FOCUS_RING,
    );
  });

  it("opens as a labelled modal dialog with focus on Close", () => {
    renderHeader();
    openSwitcher();
    const dialog = screen.getByRole("dialog", { name: "Acme network" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAttribute("id", "site-network");
    expect(
      within(dialog).getByRole("button", { name: "Close sites" }),
    ).toHaveFocus();
  });

  it("locks the page scroll while open, and frees it on close", () => {
    renderHeader();
    expect(document.body.style.overflow).toBe("");
    openSwitcher();
    expect(document.body.style.overflow).toBe("hidden");
    fireEvent.click(screen.getByRole("button", { name: "Close sites" }));
    expect(document.body.style.overflow).toBe("");
  });

  it("closes on Close and hands focus back to the title", () => {
    renderHeader();
    const trigger = openSwitcher();
    fireEvent.click(screen.getByRole("button", { name: "Close sites" }));
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveFocus();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes on Escape and hands focus back to the title", () => {
    renderHeader();
    const trigger = openSwitcher();
    within(screen.getByRole("dialog"))
      .getByRole("link", { name: "App" })
      .focus();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveFocus();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.body.style.overflow).toBe("");
  });

  it("keeps Tab inside the sheet", () => {
    renderHeader();
    openSwitcher();
    const close = screen.getByRole("button", { name: "Close sites" });
    const last = screen.getByRole("link", { name: "Café" });
    last.focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(close).toHaveFocus();
  });

  it("opens with focus on Close from Arrow Down too", () => {
    renderHeader();
    const trigger = title();
    trigger.focus();
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    expect(screen.getByRole("button", { name: "Close sites" })).toHaveFocus();
  });

  it("closes when the page changes", () => {
    const { rerender } = renderHeader({ currentHref: "/a" });
    openSwitcher();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    rerender(
      <SiteHeader
        brand="Acme"
        currentHref="/b"
        homeHref="/"
        items={[]}
        labels={LABELS}
        network={SHEET}
      />,
    );
    expect(title()).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.body.style.overflow).toBe("");
  });

  it("renders no dialog role on the server, where it never opens", () => {
    const html = renderToStaticMarkup(
      <SiteHeader
        brand="Acme"
        homeHref="/"
        items={[]}
        labels={LABELS}
        network={SHEET}
      />,
    );
    expect(html).toContain('data-fullscreen-below="768"');
    expect(html).not.toContain('role="dialog"');
    expect(html).not.toContain("aria-modal");
  });

  it("gives the no-script home link the keyboard focus ring", () => {
    const html = renderToStaticMarkup(
      <SiteHeader
        brand="Acme"
        homeHref="/"
        items={[]}
        labels={LABELS}
        network={SHEET}
      />,
    );
    const fallback = document.createElement("div");
    fallback.innerHTML = /<noscript>(.*?)<\/noscript>/s.exec(html)?.[1] ?? "";
    expect(
      within(fallback).getByRole("link", { name: LABELS.home }),
    ).toHaveClass(FOCUS_RING);
  });
});

describe("NetworkGroups", () => {
  it("gives the current site and every other site row the keyboard focus ring", () => {
    render(<NetworkGroups groups={GROUPS} homeHref="/" />);
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(3);
    links.forEach((link) => expect(link).toHaveClass(FOCUS_RING));
  });
});

describe("NetworkSwitcher at or above fullScreenBelow", () => {
  beforeEach(() => {
    stubMatchMedia(true);
  });

  it("opens as the panel: no dialog, no scroll lock, focus stays put", () => {
    renderHeader();
    const trigger = openSwitcher();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.querySelector("#site-network")).not.toHaveAttribute(
      "hidden",
    );
    expect(document.body.style.overflow).toBe("");
    expect(trigger).toHaveFocus();
  });

  it("opens at the first row on Arrow Down, as without the option", () => {
    renderHeader();
    const trigger = title();
    trigger.focus();
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    expect(screen.getByRole("link", { name: "Docs" })).toHaveFocus();
  });
});

describe("NetworkSwitcher search", () => {
  it.each([
    ["panel", true],
    ["full-screen sheet", false],
  ])("filters the rows in the %s", (_name, wide) => {
    stubMatchMedia(wide);
    renderHeader();
    openSwitcher();
    const field = screen.getByRole("searchbox", { name: "Search sites" });
    fireEvent.change(field, { target: { value: " cafe " } });
    expect(screen.getByRole("link", { name: "Café" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "App" })).toBeNull();
    // The group of the current site has no match left, so it hides.
    expect(screen.queryByRole("link", { name: "Docs" })).toBeNull();
  });

  it("says nothing matches in a polite live region", () => {
    renderHeader();
    openSwitcher();
    const status = screen.getByRole("status");
    expect(status).toBeEmptyDOMElement();
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "  zzz " },
    });
    expect(status).toHaveTextContent("No site matches “zzz”");
    expect(screen.queryAllByRole("list")).toHaveLength(0);
  });

  it("moves from the field to the first matching row on Arrow Down", () => {
    stubMatchMedia(true);
    renderHeader();
    openSwitcher();
    const field = screen.getByRole("searchbox");
    field.focus();
    fireEvent.change(field, { target: { value: "app" } });
    fireEvent.keyDown(field, { key: "ArrowDown" });
    expect(screen.getByRole("link", { name: "App" })).toHaveFocus();
  });

  it("clears the query when the switcher closes", () => {
    stubMatchMedia(true);
    renderHeader();
    openSwitcher();
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "zzz" },
    });
    fireEvent.click(title());
    fireEvent.click(title());
    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(screen.getByRole("link", { name: "App" })).toBeInTheDocument();
  });
});

describe("NetworkSwitcher header and footer", () => {
  const network: SiteNetwork = {
    footer: (
      <a href="https://status.example.com" id="footer-link">
        Status
      </a>
    ),
    groups: GROUPS,
    header: <p>Pick a site</p>,
    label: "Acme network",
  };

  it("renders the header above the groups and the footer under them", () => {
    stubMatchMedia(true);
    renderHeader({ network });
    openSwitcher();
    const panel = document.querySelector<HTMLElement>("#site-network");
    expect(panel).not.toBeNull();
    const text = panel?.textContent ?? "";
    expect(text.indexOf("Pick a site")).toBeLessThan(text.indexOf("Docs"));
    expect(text.indexOf("Café")).toBeLessThan(text.indexOf("Status"));
    expect(screen.queryByRole("button", { name: "Close sites" })).toBeNull();
  });

  it("keeps the footer's link out of the arrow keys", () => {
    stubMatchMedia(true);
    renderHeader({ network });
    openSwitcher();
    expect(screen.getByRole("link", { name: "Status" })).toBeInTheDocument();
    const last = screen.getByRole("link", { name: "Café" });
    last.focus();
    fireEvent.keyDown(last, { key: "ArrowDown" });
    // The rows wrap: the footer link is not a row.
    expect(screen.getByRole("link", { name: "Docs" })).toHaveFocus();
  });
});

describe("NetworkSwitcher Escape in the search field", () => {
  it("clears a filled query first, then closes on the second Escape", () => {
    renderHeader();
    const trigger = openSwitcher();
    const field = screen.getByRole("searchbox", { name: "Search sites" });
    fireEvent.change(field, { target: { value: "cafe" } });
    field.focus();

    fireEvent.keyDown(field, { key: "Escape" });
    expect(field).toHaveValue("");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "App" })).toBeInTheDocument();

    fireEvent.keyDown(field, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(trigger).toHaveFocus();
  });
});

describe("NetworkSwitcher sheet layer", () => {
  it("renders the open sheet outside the header, and back in it on close", () => {
    // jsdom has no top layer, so the sheet takes the body portal, as a
    // CommandDialog does there.
    const { container } = renderHeader();
    const header = container.querySelector("header");
    openSwitcher();
    const dialog = screen.getByRole("dialog");
    expect(header?.contains(dialog)).toBe(false);
    expect(dialog.parentElement).toBe(document.body);

    // Focus moves within the portalled sheet without closing it.
    screen.getByRole("link", { name: "App" }).focus();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("link", { name: "App" }), {
      key: "ArrowDown",
    });
    expect(screen.getByRole("link", { name: "Café" })).toHaveFocus();

    fireEvent.click(screen.getByRole("button", { name: "Close sites" }));
    expect(header?.contains(document.querySelector("#site-network"))).toBe(
      true,
    );
    expect(title()).toHaveFocus();
  });

  it("shows the open sheet in the top layer where the browser has one", () => {
    const shown: Element[] = [];
    const prototype = HTMLElement.prototype;
    Object.assign(prototype, {
      hidePopover: vi.fn(),
      showPopover(this: HTMLElement) {
        shown.push(this);
      },
    });
    try {
      const { container } = renderHeader();
      openSwitcher();
      const dialog = screen.getByRole("dialog");
      expect(container.querySelector("header")?.contains(dialog)).toBe(true);
      expect(dialog).toHaveAttribute("popover", "manual");
      expect(shown).toEqual([dialog]);
      fireEvent.click(screen.getByRole("button", { name: "Close sites" }));
      expect(
        document.querySelector("#site-network")?.hasAttribute("popover"),
      ).toBe(false);
    } finally {
      Reflect.deleteProperty(prototype, "showPopover");
      Reflect.deleteProperty(prototype, "hidePopover");
    }
  });
});

/** The number of `focusout` listeners a header with this network adds to the document. */
function focusOutListeners(network?: SiteNetwork): number {
  const add = vi.spyOn(document, "addEventListener");
  const { unmount } = renderHeader({ network });
  const count = add.mock.calls.filter(([type]) => type === "focusout").length;
  unmount();
  add.mockRestore();
  return count;
}

describe("NetworkSwitcher listeners", () => {
  it("adds no focusout listener for a network without the sheet options", () => {
    // The header's own menu keeps one; the 0.4.0 switcher adds none.
    expect(focusOutListeners({ groups: GROUPS, label: "Acme network" })).toBe(
      focusOutListeners(),
    );
  });

  it("removes its listeners and frees the scroll on unmount", () => {
    const add = vi.spyOn(document, "addEventListener");
    const remove = vi.spyOn(document, "removeEventListener");
    const { unmount } = renderHeader();
    openSwitcher();
    expect(document.body.style.overflow).toBe("hidden");
    act(() => {
      unmount();
    });
    const added = add.mock.calls.map(([type]) => type);
    const removed = remove.mock.calls.map(([type]) => type);
    expect(added.length).toBeGreaterThan(0);
    expect(removed).toEqual(expect.arrayContaining(added));
    expect(document.body.style.overflow).toBe("");
  });
});

/**
 * A `matchMedia` whose answer can change, like a resized window: every width
 * query answers `wide`, and `resize` tells the listeners.
 */
function stubResizableMatchMedia(initiallyWide: boolean) {
  let wide = initiallyWide;
  const listeners = new Set<() => void>();
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      addEventListener: (_type: string, listener: () => void) => {
        listeners.add(listener);
      },
      get matches() {
        return wide;
      },
      media: query,
      removeEventListener: (_type: string, listener: () => void) => {
        listeners.delete(listener);
      },
    })),
  );
  return (nextWide: boolean): void => {
    wide = nextWide;
    act(() => {
      [...listeners].forEach((listener) => {
        listener();
      });
    });
  };
}

describe("NetworkSwitcher crossing fullScreenBelow while open", () => {
  it("closes when the panel turns into the sheet, focus on the title", () => {
    const resize = stubResizableMatchMedia(true);
    renderHeader();
    const trigger = openSwitcher();
    screen.getByRole("link", { name: "App" }).focus();
    resize(false);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.body.style.overflow).toBe("");
    expect(trigger).toHaveFocus();
  });

  it("closes when the sheet turns into the panel, focus on the title", () => {
    const resize = stubResizableMatchMedia(false);
    renderHeader();
    const trigger = openSwitcher();
    expect(document.body.style.overflow).toBe("hidden");
    screen.getByRole("link", { name: "App" }).focus();
    resize(true);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(document.body.style.overflow).toBe("");
    expect(trigger).toHaveFocus();
  });
});
