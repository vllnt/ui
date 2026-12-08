"use client";

import { Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import type { ReactNode } from "react";

import type { MaterialProps } from "../../../lib/material";
import { AdapterLink, usePathname } from "../../../lib/ui-adapter";
import { cn } from "../../../lib/utils";
import { Button } from "../../atoms/button/button";
import { useSidebar } from "../../atoms/sidebar-provider/sidebar-provider";
import { ThemeToggle } from "../../molecules/theme-toggle/theme-toggle";

export type NavItem = {
  href: string;
  title: string;
};

export type NavbarSaasProps = {
  brand?: ReactNode;
  closeSidebarLabel?: string;
  navItems?: NavItem[];
  openSidebarLabel?: string;
  rightSlot?: ReactNode;
  showMobileMenu?: boolean;
  sidebarId?: string;
} & MaterialProps;

const EMPTY_NAV_ITEMS: NavItem[] = [];

function getHrefPathname(href: string): string {
  return href.split(/[#?]/, 1)[0] ?? href;
}

/**
 * Site header: the sticky top bar with a brand, links, a sidebar toggle and a
 * theme toggle. `NavbarSaas` is the one code name for the design library's
 * `organism / Site header`. A `floating` style will join it as an added prop.
 * Until then, `FloatingNavbar` stays a separate component.
 */
export function NavbarSaas({
  brand,
  closeSidebarLabel = "Close sidebar",
  material = "glass",
  navItems = EMPTY_NAV_ITEMS,
  openSidebarLabel = "Open sidebar",
  rightSlot,
  showMobileMenu = true,
  sidebarId,
}: NavbarSaasProps) {
  const pathname = usePathname();
  const { open, setOpen } = useSidebar();

  return (
    <header
      className="vllnt-glass vllnt-glass-dense sticky top-0 z-50 w-full border-b shrink-0"
      data-material={material}
      data-slot="navbar-saas"
    >
      <div className="w-full">
        <div className="mx-auto flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-4">
            {showMobileMenu ? (
              <Button
                aria-controls={sidebarId}
                aria-expanded={open}
                aria-label={open ? closeSidebarLabel : openSidebarLabel}
                data-testid="navbar-saas-mobile-trigger"
                onClick={() => {
                  setOpen(!open);
                }}
                size="icon"
                variant="ghost"
              >
                {open ? (
                  <>
                    <X className="size-4 lg:hidden" />
                    <PanelLeftClose className="hidden size-4 lg:block" />
                  </>
                ) : (
                  <>
                    <Menu className="size-4 lg:hidden" />
                    <PanelLeftOpen className="hidden size-4 lg:block" />
                  </>
                )}
              </Button>
            ) : null}
            {brand ? (
              typeof brand === "string" ? (
                <AdapterLink className="text-xl font-bold truncate" href="/">
                  {brand}
                </AdapterLink>
              ) : (
                brand
              )
            ) : null}
            {navItems.length > 0 ? (
              <nav className="hidden lg:flex gap-6">
                {navItems.map((item) => (
                  <AdapterLink
                    aria-current={
                      pathname === getHrefPathname(item.href)
                        ? "page"
                        : undefined
                    }
                    className={cn(
                      "inline-flex min-h-6 items-center text-sm font-medium transition-colors hover:text-foreground/80",
                      pathname === getHrefPathname(item.href)
                        ? "text-foreground"
                        : "text-foreground/60",
                    )}
                    href={item.href}
                    key={item.href}
                  >
                    {item.title}
                  </AdapterLink>
                ))}
              </nav>
            ) : null}
          </div>
          <div className="flex items-center gap-4">
            {rightSlot}
            <ThemeToggle
              dict={{
                theme: {
                  dark: "Dark",
                  light: "Light",
                  system: "System",
                  toggle_theme: "Toggle theme",
                },
              }}
            />
          </div>
        </div>
      </div>
    </header>
  );
}
