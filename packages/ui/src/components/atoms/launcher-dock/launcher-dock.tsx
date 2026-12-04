"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { Search } from "lucide-react";
import type { ComponentPropsWithoutRef, ReactNode, RefObject } from "react";

import type { Material, MaterialProps } from "../../../lib/material";
import { named } from "../../../lib/named";
import { assignRef } from "../../../lib/ui-sdk";
import { useMounted } from "../../../lib/use-mounted";
import { cn } from "../../../lib/utils";

/**
 * Where {@link LauncherDock} shows. `"below-desktop"` hides it (and its
 * spacer) at 1024 px and wider, with a media query in `@vllnt/ui/styles.css`.
 *
 * @public
 */
export type LauncherDockPlacement = "all" | "below-desktop";

/**
 * Props for {@link LauncherDock}.
 *
 * @public
 */
export type LauncherDockProps = Omit<
  ComponentPropsWithoutRef<"div">,
  "children"
> &
  Omit<MaterialProps, "material"> & {
    /** Hide on scroll down of the window, show again on scroll up or at the top. Other scroll containers are not watched. Defaults to `true`. */
    hideOnScroll?: boolean;
    /** Hide while a text field or contenteditable outside the dock and outside any dialog has focus (the on-screen keyboard is up). CSS `:has()` does it; without `:has()` support the dock stays shown. Defaults to `true`. */
    hideWhileEditing?: boolean;
    /** Text of the launcher button, and its accessible name. */
    label: string;
    /** Content before the launcher button inside the bar, such as an icon button. */
    leading?: ReactNode;
    /** Surface material. Defaults to `"solid"` (flat); `"glass"` opts in to glass. */
    material?: Material;
    /** Runs when the user presses the launcher button. Open the palette here. */
    onOpen: () => void;
    /** Where the dock shows. Defaults to `"all"`. */
    placement?: LauncherDockPlacement;
    /** Keyboard hint shown after mount: ⌘K on Apple platforms, Ctrl K elsewhere. The app binds the key. */
    shortcut?: "mod+k";
    /** Content after the launcher button inside the bar, such as an icon button. */
    trailing?: ReactNode;
  };

type ShortcutPlatform = "apple" | "other";

const APPLE_PLATFORM = /Mac|iPhone|iPad|iPod/;

const SCROLL_THRESHOLD = 8;

const SHORTCUT_HINT = { apple: "⌘K", other: "Ctrl K" } as const;

const SHORTCUT_KEYS = { apple: "Meta+K", other: "Control+K" } as const;

function readShortcutPlatform(): ShortcutPlatform {
  return APPLE_PLATFORM.test(navigator.userAgent) ? "apple" : "other";
}

function useScrolledAway(
  enabled: boolean,
  rootRef: RefObject<HTMLDivElement | null>,
): boolean {
  const [scrolledAway, setScrolledAway] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const readY = (): number =>
      Math.min(
        Math.max(window.scrollY, 0),
        Math.max(document.documentElement.scrollHeight - window.innerHeight, 0),
      );
    let lastY = readY();
    const handleScroll = (): void => {
      const y = readY();
      const delta = y - lastY;
      if (Math.abs(delta) < SCROLL_THRESHOLD && y > 0) return;
      lastY = y;
      if (delta > 0 && rootRef.current?.querySelector(":focus-visible")) {
        return;
      }
      setScrolledAway(delta > 0 && y > 0);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, [enabled, rootRef]);
  return enabled && scrolledAway;
}

function useDockVisibility(
  hideOnScroll: boolean,
  ref: React.Ref<HTMLDivElement> | undefined,
): { hidden: boolean; setRoot: (node: HTMLDivElement | null) => void } {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const hidden = useScrolledAway(hideOnScroll, rootRef);
  const setRoot = useCallback(
    (node: HTMLDivElement | null): void => {
      rootRef.current = node;
      assignRef(ref, node);
    },
    [ref],
  );
  return { hidden, setRoot };
}

function useShortcutPlatform(
  shortcut: LauncherDockProps["shortcut"],
): null | ShortcutPlatform {
  const mounted = useMounted();
  return mounted && shortcut !== undefined ? readShortcutPlatform() : null;
}

function LauncherButton(props: {
  label: string;
  onOpen: () => void;
  shortcut: LauncherDockProps["shortcut"];
}): React.ReactElement {
  const { label, onOpen, shortcut } = props;
  const platform = useShortcutPlatform(shortcut);
  const handleOpen = (): void => {
    onOpen();
  };
  return (
    <button
      aria-keyshortcuts={platform ? SHORTCUT_KEYS[platform] : undefined}
      className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-full px-3 text-left text-sm text-muted-foreground transition-colors hover:bg-secondary/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      data-slot="launcher-dock-button"
      onClick={handleOpen}
      type="button"
    >
      <Search aria-hidden="true" className="size-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {platform ? (
        <kbd
          aria-hidden="true"
          className="shrink-0 rounded border px-1.5 py-0.5 font-mono text-xs [@media(pointer:coarse)]:hidden"
          data-slot="launcher-dock-shortcut"
        >
          {SHORTCUT_HINT[platform]}
        </kbd>
      ) : null}
    </button>
  );
}

/**
 * Centred floating launcher bar at the bottom of the viewport, such as
 * "Search… ⌘K". Pressing it calls `onOpen`; the app opens its own palette.
 * It hides on scroll down of the window and while a text field outside a
 * dialog has focus, clears the
 * bottom safe area, and renders a spacer in its place in the page flow, so
 * the dock never covers the end of the page. Flat by default;
 * `material="glass"` opts in to glass.
 *
 * @example
 * ```tsx
 * <LauncherDock label="Search…" shortcut="mod+k" onOpen={() => setOpen(true)} />
 * ```
 *
 * @public
 */
export const LauncherDock = /* @__PURE__ */ named(
  "LauncherDock",
  ({
    className,
    hideOnScroll = true,
    hideWhileEditing = true,
    label,
    leading,
    material = "solid",
    onOpen,
    placement = "all",
    ref,
    shortcut,
    trailing,
    ...props
  }: LauncherDockProps & { ref?: React.Ref<HTMLDivElement> }) => {
    const { hidden, setRoot } = useDockVisibility(hideOnScroll, ref);
    return (
      <>
        <div
          aria-hidden="true"
          className="h-[calc(5rem+env(safe-area-inset-bottom,0px))] shrink-0"
          data-placement={placement}
          data-slot="launcher-dock-spacer"
        />
        <div
          className={cn(
            "pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none data-[hidden]:translate-y-full data-[hidden]:opacity-0",
            className,
          )}
          data-hidden={hidden ? "" : undefined}
          data-hide-while-editing={hideWhileEditing ? "" : undefined}
          data-placement={placement}
          data-slot="launcher-dock"
          inert={hidden}
          ref={setRoot}
          {...props}
        >
          <div
            className="vllnt-glass-floating vllnt-glass-dense pointer-events-auto flex w-full max-w-md items-center gap-1 rounded-full border p-1 text-foreground"
            data-glass={material === "glass" ? "on" : undefined}
            data-material={material}
          >
            {leading}
            <LauncherButton label={label} onOpen={onOpen} shortcut={shortcut} />
            {trailing}
          </div>
        </div>
      </>
    );
  },
);
