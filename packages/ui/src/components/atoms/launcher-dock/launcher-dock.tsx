"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { Search } from "lucide-react";
import type { ComponentPropsWithoutRef, ReactNode, RefObject } from "react";

import type { MaterialProps } from "../../../lib/material";
import { named } from "../../../lib/named";
import { assignRef } from "../../../lib/ui-sdk";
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
  MaterialProps & {
    /** Hide on scroll down, show again on scroll up or at the top. Defaults to `true`. */
    hideOnScroll?: boolean;
    /** Hide while a text field or contenteditable outside the dock has focus (the on-screen keyboard is up). Defaults to `true`. */
    hideWhileEditing?: boolean;
    /** Text of the launcher button, and its accessible name. */
    label: string;
    /** Content before the launcher button inside the bar, such as an icon button. */
    leading?: ReactNode;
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

const NON_TEXT_INPUT_TYPES = new Set([
  "button",
  "checkbox",
  "color",
  "file",
  "hidden",
  "image",
  "radio",
  "range",
  "reset",
  "submit",
]);

const EDITABLE_ANCESTOR =
  '[contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]';

const SHORTCUT_HINT = { apple: "⌘K", other: "Ctrl K" } as const;

const SHORTCUT_KEYS = { apple: "Meta+K", other: "Control+K" } as const;

function noopUnsubscribe(): void {
  return;
}

function subscribeNoop(): () => void {
  return noopUnsubscribe;
}

function readShortcutPlatform(): ShortcutPlatform {
  return APPLE_PLATFORM.test(navigator.userAgent) ? "apple" : "other";
}

function serverShortcutPlatform(): null {
  return null;
}

function isTextEntry(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target instanceof HTMLTextAreaElement) return !target.readOnly;
  if (target instanceof HTMLInputElement) {
    return !target.readOnly && !NON_TEXT_INPUT_TYPES.has(target.type);
  }
  return target.isContentEditable || target.closest(EDITABLE_ANCESTOR) !== null;
}

function useScrolledAway(
  enabled: boolean,
  rootRef: RefObject<HTMLDivElement | null>,
): boolean {
  const [scrolledAway, setScrolledAway] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let lastY = window.scrollY;
    const handleScroll = (): void => {
      const y = window.scrollY;
      const delta = y - lastY;
      if (Math.abs(delta) < SCROLL_THRESHOLD && y > 0) return;
      lastY = y;
      if (delta > 0 && rootRef.current?.contains(document.activeElement)) {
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

function useEditingElsewhere(
  enabled: boolean,
  rootRef: RefObject<HTMLDivElement | null>,
): boolean {
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const sync = (target: EventTarget | null): void => {
      const inDock =
        target instanceof Node && rootRef.current?.contains(target) === true;
      setEditing(!inDock && isTextEntry(target));
    };
    const handleFocusIn = (event: FocusEvent): void => {
      sync(event.target);
    };
    const handleFocusOut = (event: FocusEvent): void => {
      sync(event.relatedTarget);
    };
    document.addEventListener("focusin", handleFocusIn, { passive: true });
    document.addEventListener("focusout", handleFocusOut, { passive: true });
    return () => {
      document.removeEventListener("focusin", handleFocusIn);
      document.removeEventListener("focusout", handleFocusOut);
    };
  }, [enabled, rootRef]);
  return enabled && editing;
}

function useDockVisibility(
  hideOnScroll: boolean,
  hideWhileEditing: boolean,
  ref: React.Ref<HTMLDivElement> | undefined,
): { hidden: boolean; setRoot: (node: HTMLDivElement | null) => void } {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const scrolledAway = useScrolledAway(hideOnScroll, rootRef);
  const editing = useEditingElsewhere(hideWhileEditing, rootRef);
  const setRoot = useCallback(
    (node: HTMLDivElement | null): void => {
      rootRef.current = node;
      assignRef(ref, node);
    },
    [ref],
  );
  return { hidden: scrolledAway || editing, setRoot };
}

function useShortcutPlatform(
  shortcut: LauncherDockProps["shortcut"],
): null | ShortcutPlatform {
  const platform = useSyncExternalStore(
    subscribeNoop,
    readShortcutPlatform,
    serverShortcutPlatform,
  );
  return shortcut === undefined ? null : platform;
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
 * It hides on scroll down and while a text field has focus, clears the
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
    const { hidden, setRoot } = useDockVisibility(
      hideOnScroll,
      hideWhileEditing,
      ref,
    );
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
