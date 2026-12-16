"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";

import { FOCUS_RING } from "../../../lib/focus-ring";
import type { MaterialProps } from "../../../lib/material";
import { keyByOccurrence } from "../../../lib/occurrence-keys";
import {
  AdapterLink,
  type AdapterLinkProps,
  usePathname,
} from "../../../lib/ui-adapter";
import { restoreFocus } from "../../../lib/ui-sdk-dismiss";
import { containTab } from "../../../lib/use-focus-containment";
import { useMounted } from "../../../lib/use-mounted";
import { cn } from "../../../lib/utils";
import { useSidebar } from "../../atoms/sidebar-provider/sidebar-provider";

export type SidebarItem = {
  /** Overrides pathname matching for navigation with contextual URL state. */
  current?: boolean;
  href: string;
  title: string;
};

export type SidebarSection = {
  collapsible?: boolean;
  defaultOpen?: boolean;
  family?: boolean;
  href?: string;
  items: SidebarItem[];
  title?: string;
};

export type SidebarProps = {
  ariaLabel?: string;
  closeLabel?: string;
  id?: string;
  /**
   * Page the sidebar marks as current, matched against item and section hrefs.
   * Defaults to the adapter's `usePathname()`: the router's pathname under
   * `UIProvider`, or the browser URL after hydration with no provider. Pass it
   * when the URL the visitor sees differs from the route that renders, such as
   * a prerendered locale or variant route.
   */
  pathname?: string;
  /**
   * Set to `false` to stop the links from prefetching their pages. Left unset,
   * each link keeps the router's default prefetching. A long list of links
   * prefetches every page in view, so a site with dozens of pages may prefer `false`.
   */
  prefetch?: boolean;
  sections: SidebarSection[];
} & MaterialProps;

/** The `prefetch` prop of the nearest Sidebar, read by every link it renders. */
const PrefetchContext = /* @__PURE__ */ createContext<boolean | undefined>(
  undefined,
);

/** An `AdapterLink` that follows the Sidebar's `prefetch` prop. */
function SidebarLink(properties: AdapterLinkProps) {
  const prefetch = useContext(PrefetchContext);

  return <AdapterLink prefetch={prefetch} {...properties} />;
}

const getMobileSnapshot = () =>
  typeof window === "undefined" ? false : window.innerWidth < 1024;

const getServerMobileSnapshot = () => false;

/**
 * Tracks the viewport class. The drawer opens on desktop and closes on mobile,
 * once on subscribe and again each time a resize crosses the breakpoint.
 */
function useViewportDrawer(setOpen: (open: boolean) => void) {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      let wasMobile = getMobileSnapshot();
      setOpen(!wasMobile);

      const onResize = () => {
        const isMobile = getMobileSnapshot();
        if (isMobile !== wasMobile) {
          wasMobile = isMobile;
          setOpen(!isMobile);
        }
        onStoreChange();
      };

      window.addEventListener("resize", onResize);
      return () => {
        window.removeEventListener("resize", onResize);
      };
    },
    [setOpen],
  );

  return useSyncExternalStore(
    subscribe,
    getMobileSnapshot,
    getServerMobileSnapshot,
  );
}

const getServerFadeSnapshot = () => false;

const isScrolledDown = (container: HTMLElement | null) =>
  container !== null && container.scrollTop > 0;

const hasMoreBelow = (container: HTMLElement | null) =>
  container !== null &&
  container.scrollTop < container.scrollHeight - container.clientHeight - 1;

function noop(): void {
  /* intentional no-op: there is no container to unsubscribe from */
}

function subscribeToScroll(
  containerReference: React.RefObject<HTMLElement | null>,
  onStoreChange: () => void,
) {
  const container = containerReference.current;
  if (!container) {
    return noop;
  }

  container.addEventListener("scroll", onStoreChange, { passive: true });
  return () => {
    container.removeEventListener("scroll", onStoreChange);
  };
}

function useScrollFade(
  containerReference: React.RefObject<HTMLElement | null>,
) {
  const subscribe = useCallback(
    (onStoreChange: () => void) =>
      subscribeToScroll(containerReference, onStoreChange),
    [containerReference],
  );
  const showTopFade = useSyncExternalStore(
    subscribe,
    () => isScrolledDown(containerReference.current),
    getServerFadeSnapshot,
  );
  const showBottomFade = useSyncExternalStore(
    subscribe,
    () => hasMoreBelow(containerReference.current),
    getServerFadeSnapshot,
  );

  return { showBottomFade, showTopFade };
}

type CollapsibleSectionProps = {
  children: React.ReactNode;
  collapsible?: boolean;
  defaultOpen?: boolean;
  title: string;
};

function CollapsibleSection({
  children,
  collapsible = false,
  defaultOpen = true,
  title,
}: CollapsibleSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const panelId = useId();

  if (!collapsible) {
    return (
      <>
        <div className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          {title}
        </div>
        {children}
      </>
    );
  }

  return (
    <>
      <button
        aria-controls={panelId}
        aria-expanded={isOpen}
        className={cn(
          "flex w-full items-center justify-between rounded-md px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors",
          FOCUS_RING,
        )}
        onClick={() => {
          setIsOpen(!isOpen);
        }}
        type="button"
      >
        <span>{title}</span>
        <ChevronDown
          className={cn(
            "size-3 transition-transform duration-200",
            isOpen && "rotate-180",
          )}
        />
      </button>
      {/* `inert`, not `hidden`: the grid keeps its display so the fold
          animates, and a folded section leaves the tab order and a11y tree. */}
      <div
        className={cn(
          "grid transition-all duration-200 ease-in-out",
          isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
        id={panelId}
        inert={!isOpen}
      >
        {/* 4 px of room, so the clip box shows a focused link's whole ring. */}
        <div className="-m-1 overflow-hidden p-1">{children}</div>
      </div>
    </>
  );
}

type FamilyNavProps = {
  isMobile: boolean;
  onNavigate: () => void;
  pathname: string;
  sections: SidebarSection[];
};

const FAMILY_ROW_CLASS = cn(
  "flex w-full items-center justify-between px-3 py-1.5 rounded-md text-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors",
  FOCUS_RING,
);

const BACK_BUTTON_CLASS = cn(
  "flex w-full items-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors",
  FOCUS_RING,
);

const FAMILY_TITLE_LINK_CLASS = cn(
  "inline-flex min-h-6 min-w-6 items-center rounded-sm text-sm font-semibold hover:underline",
  FOCUS_RING,
);

function FamilyRowLabel({ section }: { section: SidebarSection }) {
  return (
    <>
      <span>{section.title}</span>
      <span className="flex items-center gap-1 text-xs">
        {section.items.length}
        <ChevronRight className="size-3" />
      </span>
    </>
  );
}

function FamilyList({
  isMobile,
  onNavigate,
  onOpen,
  sections,
}: {
  isMobile: boolean;
  onNavigate: () => void;
  onOpen: (title: string) => void;
  sections: SidebarSection[];
}) {
  return (
    <div className="space-y-1">
      <div className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
        Components
      </div>
      <div className="space-y-0.5">
        {keyByOccurrence(
          sections,
          (section) => `${section.href ?? ""}|${section.title ?? ""}`,
        ).map(({ item: section, key }) =>
          section.href ? (
            <SidebarLink
              className={FAMILY_ROW_CLASS}
              href={section.href}
              key={key}
              onClick={() => {
                if (isMobile) {
                  onNavigate();
                }
              }}
            >
              <FamilyRowLabel section={section} />
            </SidebarLink>
          ) : (
            <button
              className={FAMILY_ROW_CLASS}
              key={key}
              onClick={() => {
                onOpen(section.title ?? "");
              }}
              type="button"
            >
              <FamilyRowLabel section={section} />
            </button>
          ),
        )}
      </div>
    </div>
  );
}

function getHrefPathname(href: string): string {
  return href.split(/[#?]/, 1)[0] ?? href;
}

function isCurrentItem(item: SidebarItem, pathname: string): boolean {
  return item.current ?? pathname === getHrefPathname(item.href);
}

function getAriaCurrent(
  item: SidebarItem,
  pathname: string,
): "page" | "true" | undefined {
  if (item.current !== undefined) {
    return item.current ? "true" : undefined;
  }

  return pathname === getHrefPathname(item.href) ? "page" : undefined;
}

function FamilyItems({
  isMobile,
  onBack,
  onNavigate,
  pathname,
  section,
}: {
  isMobile: boolean;
  onBack: () => void;
  onNavigate: () => void;
  pathname: string;
  section: SidebarSection;
}) {
  return (
    <div className="space-y-1">
      <button className={BACK_BUTTON_CLASS} onClick={onBack} type="button">
        <ChevronLeft className="size-3" />
        <span>All families</span>
      </button>
      <div className="flex items-center justify-between px-3 pb-1">
        {section.href ? (
          <SidebarLink
            className={FAMILY_TITLE_LINK_CLASS}
            href={section.href}
            onClick={() => {
              if (isMobile) {
                onNavigate();
              }
            }}
          >
            {section.title}
          </SidebarLink>
        ) : (
          <span className="text-sm font-semibold">{section.title}</span>
        )}
        <span className="text-xs text-muted-foreground">
          {section.items.length}
        </span>
      </div>
      <div className="space-y-0.5">
        {section.items.map((item) => (
          <SidebarLink
            aria-current={getAriaCurrent(item, pathname)}
            className={cn(
              "block px-3 py-1.5 rounded-md text-sm transition-colors",
              FOCUS_RING,
              isCurrentItem(item, pathname)
                ? "bg-accent text-accent-foreground font-medium"
                : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
            )}
            href={item.href}
            key={item.href}
            onClick={() => {
              if (isMobile) {
                onNavigate();
              }
            }}
          >
            {item.title}
          </SidebarLink>
        ))}
      </div>
    </div>
  );
}

/**
 * Single-pane drill-down for grouped component families: the family list (ROOT)
 * or one family's items (FAMILY), so a long flat list never renders at once.
 * Auto-drills into the family that contains the active route, re-syncing on
 * navigation while still allowing manual drill / back between routes.
 *
 * @param sections - family-tagged sidebar sections (each `title` is a family)
 * @param pathname - current route, used to detect + auto-open the active family
 */
function FamilyNav({
  isMobile,
  onNavigate,
  pathname,
  sections,
}: FamilyNavProps) {
  const activeTitle =
    sections.find(
      (section) =>
        (section.href && getHrefPathname(section.href) === pathname) ||
        section.items.some((item) => getHrefPathname(item.href) === pathname),
    )?.title ?? null;

  const [routeKey, setRouteKey] = useState(pathname);
  const [openTitle, setOpenTitle] = useState<null | string>(activeTitle);

  if (routeKey !== pathname) {
    setRouteKey(pathname);
    setOpenTitle(activeTitle);
  }

  const openSection =
    openTitle === null
      ? null
      : (sections.find((section) => section.title === openTitle) ?? null);

  if (openSection) {
    return (
      <FamilyItems
        isMobile={isMobile}
        onBack={() => {
          setOpenTitle(null);
        }}
        onNavigate={onNavigate}
        pathname={pathname}
        section={openSection}
      />
    );
  }

  return (
    <FamilyList
      isMobile={isMobile}
      onNavigate={onNavigate}
      onOpen={(title) => {
        setOpenTitle(title);
      }}
      sections={sections}
    />
  );
}

type MobileFocusTrapOptions = {
  isMobile: boolean;
  open: boolean;
  scrollContainerReference: React.RefObject<HTMLElement | null>;
  setOpen: (open: boolean) => void;
  sidebarReference: React.RefObject<HTMLElement | null>;
};

function useMobileFocusTrap({
  isMobile,
  open,
  scrollContainerReference,
  setOpen,
  sidebarReference,
}: MobileFocusTrapOptions) {
  useEffect(() => {
    if (!isMobile || !open) return;

    const containFocus = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        return;
      }
      if (event.key !== "Tab") return;

      const sidebar = sidebarReference.current;
      if (!sidebar) return;

      containTab(event, sidebar, scrollContainerReference.current);
    };

    document.addEventListener("keydown", containFocus);
    return () => {
      document.removeEventListener("keydown", containFocus);
    };
  }, [isMobile, open, scrollContainerReference, setOpen, sidebarReference]);
}

type MobileFocusReturnOptions = {
  isMobile: boolean;
  open: boolean;
  returnFocusRef: React.RefObject<HTMLElement | null>;
  scrollContainerRef: React.RefObject<HTMLElement | null>;
};

function useMobileFocusReturn({
  isMobile,
  open,
  returnFocusRef,
  scrollContainerRef,
}: MobileFocusReturnOptions) {
  const wasMobileOpenReference = useRef(false);

  useEffect(() => {
    const wasMobileOpen = wasMobileOpenReference.current;

    if (isMobile && open && !wasMobileOpen) {
      returnFocusRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      scrollContainerRef.current?.focus();
    } else if (wasMobileOpen && (!isMobile || !open)) {
      if (returnFocusRef.current) restoreFocus(returnFocusRef.current);
      returnFocusRef.current = null;
    }

    wasMobileOpenReference.current = isMobile && open;
  }, [isMobile, open, returnFocusRef, scrollContainerRef]);
}

type SectionLinksProps = {
  isMobile: boolean;
  onNavigate: () => void;
  pathname: string;
  section: SidebarSection;
};

function SectionLinks({
  isMobile,
  onNavigate,
  pathname,
  section,
}: SectionLinksProps) {
  return (
    <div className={section.title ? "space-y-0.5" : "space-y-1"}>
      {section.items.map((item) => (
        <SidebarLink
          aria-current={getAriaCurrent(item, pathname)}
          className={cn(
            section.title
              ? "block px-3 py-1.5 rounded-md text-sm transition-colors"
              : "flex items-center px-3 py-2 rounded-md text-sm font-medium transition-colors",
            FOCUS_RING,
            isCurrentItem(item, pathname)
              ? "bg-accent text-accent-foreground"
              : section.title
                ? "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                : "hover:bg-accent hover:text-accent-foreground",
            section.title && isCurrentItem(item, pathname) && "font-medium",
          )}
          href={item.href}
          key={item.href}
          onClick={() => {
            if (isMobile) {
              onNavigate();
            }
          }}
        >
          {item.title}
        </SidebarLink>
      ))}
    </div>
  );
}

type AsideClassNameOptions = {
  collapsed: boolean;
  isMobile: boolean;
  open: boolean;
};

/**
 * Server output and the hydration render assume a wide screen. On a narrow
 * one, `max-lg:invisible` keeps that off-screen drawer out of the Tab order
 * until the client knows the viewport.
 */
function getAsideClassName({
  collapsed,
  isMobile,
  open,
}: AsideClassNameOptions): string {
  return cn(
    "vllnt-glass vllnt-glass-dense fixed lg:relative top-16 lg:top-0 bottom-0 lg:bottom-auto left-0 z-40 lg:h-full transition-[transform,width] duration-300 ease-in-out",
    "flex flex-col",
    "overflow-hidden",
    "shrink-0",
    collapsed ? "border-r-0" : "border-r",
    collapsed ? "w-0" : isMobile ? "w-[calc(100%-3rem)] max-w-80" : "w-64",
    isMobile && open && "translate-x-0",
    isMobile && !open && "-translate-x-full",
    !isMobile &&
      !collapsed &&
      "-translate-x-full lg:translate-x-0 max-lg:invisible",
    !isMobile && collapsed && "-translate-x-full",
  );
}

type ScrollFadesProps = {
  showBottomFade: boolean;
  showTopFade: boolean;
};

function ScrollFades({ showBottomFade, showTopFade }: ScrollFadesProps) {
  return (
    <>
      {/* Top fade */}
      {showTopFade ? (
        <div className="absolute top-0 left-0 right-0 h-8 bg-gradient-to-b from-background to-transparent pointer-events-none z-20" />
      ) : null}

      {/* Bottom fade */}
      {showBottomFade ? (
        <div className="absolute bottom-0 left-0 right-0 h-8 bg-gradient-to-t from-background to-transparent pointer-events-none z-20" />
      ) : null}
    </>
  );
}

type SidebarSectionsProps = {
  isMobile: boolean;
  onNavigate: () => void;
  pathname: string;
  sections: SidebarSection[];
};

function SidebarSections({
  isMobile,
  onNavigate,
  pathname,
  sections,
}: SidebarSectionsProps) {
  const familySections = sections.filter((section) => section.family);
  const otherSections = sections.filter((section) => !section.family);

  return (
    <div className="space-y-4">
      {otherSections.map((section, sectionIndex) => {
        const sectionItems = (
          <SectionLinks
            isMobile={isMobile}
            onNavigate={onNavigate}
            pathname={pathname}
            section={section}
          />
        );

        return (
          <div className="space-y-1" key={section.title || sectionIndex}>
            {section.title ? (
              <CollapsibleSection
                collapsible={section.collapsible}
                defaultOpen={section.defaultOpen ?? true}
                title={section.title}
              >
                {sectionItems}
              </CollapsibleSection>
            ) : (
              sectionItems
            )}
          </div>
        );
      })}
      {familySections.length > 0 ? (
        <FamilyNav
          isMobile={isMobile}
          onNavigate={onNavigate}
          pathname={pathname}
          sections={familySections}
        />
      ) : null}
    </div>
  );
}

type SidebarFocusOptions = MobileFocusTrapOptions & {
  returnFocusReference: React.RefObject<HTMLElement | null>;
};

/** Focus trap + focus return for the mobile drawer, in that effect order. */
function useSidebarFocus({
  isMobile,
  open,
  returnFocusReference,
  scrollContainerReference,
  setOpen,
  sidebarReference,
}: SidebarFocusOptions) {
  useMobileFocusTrap({
    isMobile,
    open,
    scrollContainerReference,
    setOpen,
    sidebarReference,
  });
  useMobileFocusReturn({
    isMobile,
    open,
    returnFocusRef: returnFocusReference,
    scrollContainerRef: scrollContainerReference,
  });
}

type MobileOverlayProps = {
  closeLabel: string;
  setOpen: (open: boolean) => void;
};

function MobileOverlay({ closeLabel, setOpen }: MobileOverlayProps) {
  return (
    <button
      aria-label={closeLabel}
      className="fixed inset-0 z-40 bg-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring lg:hidden"
      data-testid="sidebar-overlay"
      onClick={() => {
        setOpen(false);
      }}
      type="button"
    />
  );
}

export function Sidebar({
  ariaLabel = "Sidebar navigation",
  closeLabel = "Close sidebar",
  id = "site-sidebar",
  material = "glass",
  pathname: pathnameOverride,
  prefetch,
  sections,
}: SidebarProps) {
  const routerPathname = usePathname();
  const pathname = pathnameOverride ?? routerPathname;
  const { open, setOpen } = useSidebar();
  const isMobile = useViewportDrawer(setOpen);
  const mounted = useMounted();
  const returnFocusReference = useRef<HTMLElement | null>(null);
  const scrollContainerReference = useRef<HTMLElement>(null);
  const sidebarReference = useRef<HTMLElement>(null);
  const scrollFades = useScrollFade(scrollContainerReference);

  useSidebarFocus({
    isMobile,
    open,
    returnFocusReference,
    scrollContainerReference,
    setOpen,
    sidebarReference,
  });

  const collapsed = mounted && !isMobile && !open;

  const handleNavigate = () => {
    returnFocusReference.current = null;
    setOpen(false);
  };

  return (
    <>
      {/* Mobile overlay */}
      {isMobile && open ? (
        <MobileOverlay closeLabel={closeLabel} setOpen={setOpen} />
      ) : null}

      {/* Sidebar */}
      <aside
        className={getAsideClassName({ collapsed, isMobile, open })}
        data-material={material}
        id={id}
        inert={(isMobile && !open) || collapsed ? true : undefined}
        ref={sidebarReference}
      >
        <div className="relative flex-1 overflow-hidden">
          <ScrollFades {...scrollFades} />

          <nav
            aria-label={ariaLabel}
            className="flex-1 h-full overflow-y-auto overscroll-contain p-4 focus:outline-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            ref={scrollContainerReference}
            tabIndex={isMobile && open ? -1 : undefined}
          >
            <PrefetchContext.Provider value={prefetch}>
              <SidebarSections
                isMobile={isMobile}
                onNavigate={handleNavigate}
                pathname={pathname}
                sections={sections}
              />
            </PrefetchContext.Provider>
          </nav>
        </div>
      </aside>
    </>
  );
}
