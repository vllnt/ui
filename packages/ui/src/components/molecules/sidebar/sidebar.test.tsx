import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { routerAt } from "../../../__tests__/router-adapter";
import {
  SidebarProvider,
  useSidebar,
} from "../../atoms/sidebar-provider/sidebar-provider";

import { Sidebar, type SidebarSection } from "./sidebar";

const FOCUS_RING = [
  "focus-visible:outline-none",
  "focus-visible:ring-2",
  "focus-visible:ring-ring",
  "focus-visible:ring-offset-2",
];

function lacksRing(element: HTMLElement): boolean {
  return !FOCUS_RING.every((name) => element.classList.contains(name));
}

let mockPathname = "/docs/components";

const sections: SidebarSection[] = [
  {
    items: [
      { href: "/", title: "Overview" },
      { href: "/docs/components", title: "Components" },
    ],
  },
  {
    items: [
      { href: "/docs/forms", title: "Forms" },
      { href: "/docs/navigation", title: "Navigation" },
    ],
    title: "Guides",
  },
];

function setViewportWidth(width: number) {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    value: width,
    writable: true,
  });
  act(() => {
    window.dispatchEvent(new Event("resize"));
  });
}

function SidebarStateProbe() {
  const { open, setOpen } = useSidebar();

  return (
    <>
      <span data-testid="sidebar-state">{open ? "open" : "closed"}</span>
      <button
        onClick={() => {
          setOpen(true);
        }}
        type="button"
      >
        Open sidebar
      </button>
      <button
        onClick={() => {
          setOpen(false);
        }}
        type="button"
      >
        Close sidebar
      </button>
    </>
  );
}

function renderSidebar(sidebarSections: SidebarSection[] = sections) {
  return render(
    <SidebarProvider>
      <Sidebar sections={sidebarSections} />
      <SidebarStateProbe />
    </SidebarProvider>,
    { wrapper: routerAt(mockPathname) },
  );
}

async function expectState(state: "closed" | "open") {
  await waitFor(() => {
    expect(screen.getByTestId("sidebar-state")).toHaveTextContent(state);
  });
}

describe("Sidebar", () => {
  beforeEach(() => {
    mockPathname = "/docs/components";
    setViewportWidth(1280);
  });

  it("renders sections, links, and active route state", async () => {
    renderSidebar();
    await expectState("open");
    expect(screen.getByText("Guides")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Components" })).toHaveClass(
      "bg-accent",
      "text-accent-foreground",
    );
    expect(screen.getByRole("link", { name: "Components" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Forms" })).toHaveAttribute(
      "href",
      "/docs/forms",
    );
  });

  it("marks the page named by the pathname prop instead of the router pathname", async () => {
    render(
      <SidebarProvider>
        <Sidebar pathname="/docs/forms" sections={sections} />
        <SidebarStateProbe />
      </SidebarProvider>,
      { wrapper: routerAt(mockPathname) },
    );
    await expectState("open");

    expect(screen.getByRole("link", { name: "Forms" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(
      screen.getByRole("link", { name: "Components" }),
    ).not.toHaveAttribute("aria-current");
  });

  it("falls back to the router pathname when the pathname prop is omitted", async () => {
    renderSidebar();
    await expectState("open");

    expect(screen.getByRole("link", { name: "Components" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Forms" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("leaves link prefetching to the router unless the prefetch prop is set", async () => {
    renderSidebar();
    await expectState("open");

    expect(screen.getByRole("link", { name: "Forms" })).not.toHaveAttribute(
      "data-prefetch",
    );
  });

  it.each([
    [
      "the section and family-list links",
      "/docs/components",
      ["Overview", "Forms", "Core"],
    ],
    ["the open family's links", "/components/button", ["Core", "Button"]],
  ])(
    "turns prefetching off for %s when prefetch is false",
    async (_name, pathname, names) => {
      mockPathname = pathname;
      render(
        <SidebarProvider>
          <Sidebar
            prefetch={false}
            sections={[
              ...sections,
              {
                family: true,
                href: "/families/core",
                items: [{ href: "/components/button", title: "Button" }],
                title: "Core",
              },
            ]}
          />
          <SidebarStateProbe />
        </SidebarProvider>,
        { wrapper: routerAt(mockPathname) },
      );
      await expectState("open");

      expect(
        names.map(
          (name) =>
            screen.getByRole("link", { name: new RegExp(name) }).dataset
              .prefetch,
        ),
      ).toEqual(names.map(() => "false"));
    },
  );

  it("supports explicit current state for query-backed navigation", async () => {
    renderSidebar([
      {
        items: [
          {
            current: true,
            href: "/native?platform=native",
            title: "React Native",
          },
          {
            current: false,
            href: "/docs/components",
            title: "Components",
          },
        ],
        title: "Renderers",
      },
    ]);
    await waitFor(() => {
      expect(
        screen.getByRole("link", { name: "React Native" }),
      ).toHaveAttribute("aria-current", "true");
    });
    expect(
      screen.getByRole("link", { name: "Components" }),
    ).not.toHaveAttribute("aria-current");
  });

  it("honors collapsible section default state and toggles it", () => {
    renderSidebar([
      {
        collapsible: true,
        defaultOpen: false,
        items: [{ href: "/docs/forms", title: "Forms" }],
        title: "Guides",
      },
    ]);
    const trigger = screen.getByRole("button", { name: "Guides" });
    const panel = trigger.nextElementSibling;
    expect(panel).toHaveAttribute("inert");
    fireEvent.click(trigger);
    expect(panel).not.toHaveAttribute("inert");
    expect(screen.getByRole("link", { name: "Forms" })).toHaveAttribute(
      "href",
      "/docs/forms",
    );
  });

  it("exposes the section toggle's open state and the region it controls", () => {
    renderSidebar([
      {
        collapsible: true,
        defaultOpen: false,
        items: [{ href: "/docs/forms", title: "Forms" }],
        title: "Guides",
      },
    ]);
    const trigger = screen.getByRole("button", { name: "Guides" });
    const panel = trigger.nextElementSibling;
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(panel?.id).toBeTruthy();
    expect(trigger).toHaveAttribute("aria-controls", panel?.id);
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("opens on desktop and closes on mobile resize", async () => {
    renderSidebar();
    await expectState("open");
    setViewportWidth(390);
    await expectState("closed");
    setViewportWidth(1280);
    await expectState("open");
  });

  it("uses a bounded drawer, closes on Escape, and restores focus", async () => {
    setViewportWidth(768);
    const { container } = renderSidebar();
    await waitFor(() => {
      expect(screen.getByTestId("sidebar-state")).toHaveTextContent("closed");
      expect(container.querySelector("aside")).toHaveAttribute("inert");
    });
    const openButton = screen.getByRole("button", { name: "Open sidebar" });
    openButton.focus();
    fireEvent.click(openButton);
    await waitFor(() => {
      expect(container.querySelector("aside")).toHaveClass(
        "w-[calc(100%-3rem)]",
        "max-w-80",
      );
      expect(container.querySelector("aside")).not.toHaveAttribute("inert");
      expect(screen.getByRole("navigation")).toHaveFocus();
    });
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => {
      expect(screen.getByTestId("sidebar-state")).toHaveTextContent("closed");
      expect(openButton).toHaveFocus();
    });
  });

  it("closes the mobile overlay on click", async () => {
    setViewportWidth(390);
    renderSidebar();
    await expectState("closed");
    fireEvent.click(screen.getByRole("button", { name: "Open sidebar" }));
    await expectState("open");
    const overlay = screen.getByTestId("sidebar-overlay");
    fireEvent.click(overlay);
    await expectState("closed");
  });

  it("closes the mobile sidebar when a link is selected", async () => {
    setViewportWidth(390);
    renderSidebar();
    await expectState("closed");
    fireEvent.click(screen.getByRole("button", { name: "Open sidebar" }));
    fireEvent.click(screen.getByRole("link", { name: "Forms" }));
    await expectState("closed");
  });

  it("collapses to zero width on desktop when closed", async () => {
    const { container } = renderSidebar();
    await expectState("open");
    expect(container.querySelector("aside")).toHaveClass("w-64");
    fireEvent.click(screen.getByRole("button", { name: "Close sidebar" }));
    await waitFor(() => {
      expect(container.querySelector("aside")).toHaveClass("w-0", "border-r-0");
      expect(container.querySelector("aside")).toHaveAttribute("inert");
    });
    fireEvent.click(screen.getByRole("button", { name: "Open sidebar" }));
    await waitFor(() => {
      expect(container.querySelector("aside")).toHaveClass("w-64");
      expect(container.querySelector("aside")).not.toHaveAttribute("inert");
    });
  });
});

describe("Sidebar server output", () => {
  it("keeps the narrow-screen drawer and folded sections out of the Tab order before hydration", () => {
    const html = document.createElement("div");
    html.innerHTML = renderToString(
      <SidebarProvider>
        <Sidebar
          sections={[
            ...sections,
            {
              collapsible: true,
              defaultOpen: false,
              items: [{ href: "/docs/theming", title: "Theming" }],
              title: "Advanced",
            },
          ]}
        />
      </SidebarProvider>,
    );

    expect(html.querySelector("aside")).toHaveClass(
      "max-lg:invisible",
      "lg:translate-x-0",
    );
    expect(
      html.querySelector('a[href="/docs/theming"]')?.closest("[inert]"),
    ).not.toBeNull();
    expect(
      html.querySelector('a[href="/docs/forms"]')?.closest("[inert]"),
    ).toBeNull();
  });

  it("hydrates with no provider, then marks the browser URL's page and opens its family", async () => {
    const familySections: SidebarSection[] = [
      ...sections,
      {
        family: true,
        href: "/families/core",
        items: [{ href: "/components/button", title: "Button" }],
        title: "Core",
      },
    ];
    const tree = (
      <SidebarProvider>
        <Sidebar sections={familySections} />
      </SidebarProvider>
    );
    const container = document.createElement("div");
    container.innerHTML = renderToString(tree);
    document.body.append(container);
    expect(container.querySelector("[aria-current]")).toBeNull();

    window.history.replaceState(null, "", "/components/button");
    const hydrationErrors: unknown[] = [];
    const root = hydrateRoot(container, tree, {
      onRecoverableError: (error) => hydrationErrors.push(error),
    });

    try {
      await waitFor(() => {
        expect(
          within(container).getByRole("link", { name: "Button" }),
        ).toHaveAttribute("aria-current", "page");
      });
      expect(hydrationErrors).toEqual([]);
    } finally {
      act(() => {
        root.unmount();
      });
      container.remove();
      window.history.replaceState(null, "", "/");
    }
  });
});

function pressKey(target: Document | Element, key: string, shiftKey = false) {
  return fireEvent.keyDown(target, { key, shiftKey });
}

async function openMobileDrawer(sidebarSections: SidebarSection[] = sections) {
  setViewportWidth(390);
  renderSidebar(sidebarSections);
  await expectState("closed");
  const opener = screen.getByRole("button", { name: "Open sidebar" });
  opener.focus();
  fireEvent.click(opener);
  await expectState("open");
  await waitFor(() => {
    expect(screen.getByRole("navigation")).toHaveFocus();
  });
  return { navigation: screen.getByRole("navigation"), opener };
}

describe("Sidebar focus trap", () => {
  beforeEach(() => {
    mockPathname = "/docs/components";
    setViewportWidth(1280);
  });

  it("wraps Tab from the last link to the first", async () => {
    await openMobileDrawer();
    const links = screen.getAllByRole("link");
    links.at(-1)?.focus();
    expect(pressKey(links.at(-1) ?? document, "Tab")).toBe(false);
    expect(links[0]).toHaveFocus();
  });

  it("wraps Shift+Tab from the first link to the last", async () => {
    await openMobileDrawer();
    const links = screen.getAllByRole("link");
    links[0]?.focus();
    expect(pressKey(links[0] ?? document, "Tab", true)).toBe(false);
    expect(links.at(-1)).toHaveFocus();
  });

  it("leaves Tab alone between the first and the last link", async () => {
    await openMobileDrawer();
    const links = screen.getAllByRole("link");
    links[1]?.focus();
    expect(pressKey(links[1] ?? document, "Tab")).toBe(true);
    expect(pressKey(links[1] ?? document, "Tab", true)).toBe(true);
    expect(links[1]).toHaveFocus();
  });

  it("pulls focus back in when Tab starts outside the drawer", async () => {
    const { opener } = await openMobileDrawer();
    const links = screen.getAllByRole("link");
    opener.focus();
    expect(pressKey(opener, "Tab")).toBe(false);
    expect(links[0]).toHaveFocus();
    opener.focus();
    expect(pressKey(opener, "Tab", true)).toBe(false);
    expect(links.at(-1)).toHaveFocus();
  });

  it("sends Shift+Tab from the scroll container to the last link", async () => {
    const { navigation } = await openMobileDrawer();
    expect(navigation).toHaveFocus();
    expect(pressKey(navigation, "Tab", true)).toBe(false);
    expect(screen.getAllByRole("link").at(-1)).toHaveFocus();
  });

  it("lets Tab leave the scroll container for the first link", async () => {
    const { navigation } = await openMobileDrawer();
    expect(pressKey(navigation, "Tab")).toBe(true);
    expect(navigation).toHaveFocus();
  });

  it("keeps focus on the scroll container when nothing inside can take it", async () => {
    const { navigation, opener } = await openMobileDrawer([]);
    opener.focus();
    expect(pressKey(opener, "Tab")).toBe(false);
    expect(navigation).toHaveFocus();
  });

  it("closes on Escape and stops trapping Tab", async () => {
    const { opener } = await openMobileDrawer();
    pressKey(document, "Escape");
    await expectState("closed");
    expect(opener).toHaveFocus();
    expect(pressKey(opener, "Tab")).toBe(true);
    expect(pressKey(opener, "Tab", true)).toBe(true);
  });

  it("does not trap Tab or close on Escape on a desktop viewport", async () => {
    renderSidebar();
    await expectState("open");
    const links = screen.getAllByRole("link");
    links.at(-1)?.focus();
    expect(pressKey(links.at(-1) ?? document, "Tab")).toBe(true);
    pressKey(document, "Escape");
    expect(screen.getByTestId("sidebar-state")).toHaveTextContent("open");
  });

  it("does not trap Tab while the mobile drawer is closed", async () => {
    setViewportWidth(390);
    renderSidebar();
    await expectState("closed");
    const opener = screen.getByRole("button", { name: "Open sidebar" });
    opener.focus();
    expect(pressKey(opener, "Tab")).toBe(true);
    expect(pressKey(opener, "Tab", true)).toBe(true);
  });
});

/** The links and buttons inside the sidebar, not the test's probe buttons. */
function controlsIn(container: HTMLElement): HTMLElement[] {
  return [
    ...(container
      .querySelector("aside")
      ?.querySelectorAll<HTMLElement>("a, button") ?? []),
  ];
}

describe("Sidebar focus ring", () => {
  const familySections: SidebarSection[] = [
    ...sections,
    {
      collapsible: true,
      items: [{ href: "/docs/theming", title: "Theming" }],
      title: "More",
    },
    {
      family: true,
      href: "/families/core",
      items: [{ href: "/components/button", title: "Button" }],
      title: "Core",
    },
    {
      family: true,
      items: [{ href: "/components/chart", title: "Chart" }],
      title: "Data",
    },
  ];

  beforeEach(() => {
    mockPathname = "/docs/components";
    setViewportWidth(1280);
  });

  it("rings every link and button in the section and family lists", async () => {
    const { container } = renderSidebar(familySections);
    await expectState("open");
    const controls = controlsIn(container);
    expect(controls.map((control) => control.textContent)).toEqual(
      expect.arrayContaining(["Overview", "Forms", "More", "Data1"]),
    );
    expect(controls.filter(lacksRing)).toEqual([]);
  });

  it("rings the back button and every link in an open family", async () => {
    const { container } = renderSidebar(familySections);
    await expectState("open");
    fireEvent.click(screen.getByRole("button", { name: /Data/ }));
    expect(
      screen.getByRole("button", { name: "All families" }),
    ).toBeInTheDocument();
    expect(controlsIn(container).filter(lacksRing)).toEqual([]);
  });

  it("rings the family title link once the route opens its family", async () => {
    mockPathname = "/components/button";
    const { container } = renderSidebar(familySections);
    await expectState("open");
    expect(screen.getByRole("link", { name: "Core" })).toHaveClass(
      ...FOCUS_RING,
    );
    expect(controlsIn(container).filter(lacksRing)).toEqual([]);
  });

  it("insets the mobile overlay's ring so it stays on screen", async () => {
    setViewportWidth(390);
    renderSidebar();
    await expectState("closed");
    fireEvent.click(screen.getByRole("button", { name: "Open sidebar" }));
    await expectState("open");
    expect(screen.getByTestId("sidebar-overlay")).toHaveClass(
      "focus-visible:outline-none",
      "focus-visible:ring-2",
      "focus-visible:ring-inset",
      "focus-visible:ring-ring",
    );
  });
});
