import { useEffect, useRef } from "react";

import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";

import {
  SidebarProvider,
  useSidebar,
} from "../../atoms/sidebar-provider/sidebar-provider";

import { Sidebar, type SidebarSection } from "./sidebar";

const pageSections: SidebarSection[] = [
  {
    items: [
      { href: "/introduction", title: "Introduction" },
      { href: "/getting-started", title: "Getting Started" },
    ],
    title: "Overview",
  },
  {
    collapsible: true,
    defaultOpen: false,
    items: [{ href: "/forms", title: "Forms" }],
    title: "Guides",
  },
];

function MenuButton(): React.ReactElement {
  const { open, setOpen } = useSidebar();

  return (
    <button
      aria-expanded={open}
      onClick={() => {
        setOpen(!open);
      }}
      type="button"
    >
      Menu
    </button>
  );
}

/** A page with a menu button, a Sidebar and a link after it. */
export function SidebarPage(): React.ReactElement {
  return (
    <SidebarProvider>
      <MenuButton />
      <div style={{ display: "flex", height: 400 }}>
        <Sidebar pathname="/introduction" sections={pageSections} />
      </div>
      <a href="#after">After</a>
    </SidebarProvider>
  );
}

/**
 * The server HTML of {@link SidebarPage}, never hydrated: what a visitor gets
 * before React runs, or when JavaScript fails.
 */
export function SidebarServerHtml(): React.ReactElement {
  return (
    <div
      dangerouslySetInnerHTML={{ __html: renderToString(<SidebarPage />) }}
    />
  );
}

/** The server HTML of {@link SidebarPage}, then hydrated as an app would be. */
export function SidebarHydrated(): React.ReactElement {
  const containerReference = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerReference.current;
    if (!container) return;
    container.innerHTML = renderToString(<SidebarPage />);
    const root = hydrateRoot(container, <SidebarPage />);
    return () => {
      queueMicrotask(() => {
        root.unmount();
      });
    };
  }, []);

  return <div ref={containerReference} />;
}
