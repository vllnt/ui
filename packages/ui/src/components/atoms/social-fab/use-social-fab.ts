"use client";

import {
  type FocusEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { useEscapeKey } from "../../../lib/use-escape-key";
import { useViewportBelow } from "../../../lib/use-viewport-below";

export type SocialFabState = {
  isExpanded: boolean;
  isMobile: boolean;
  showShareMenu: boolean;
};

export type UseSocialFabOptions = {
  onAction?: (actionId: string) => void;
  onClose?: (trigger: string) => void;
  onOpen?: (trigger: string, device: string) => void;
};

export type SocialFabHandlers = {
  close: (trigger: string) => void;
  handleMouseEnter: () => void;
  handleMouseLeave: () => void;
  handleShareToggle: () => void;
  handleToggle: () => void;
};

function useExpansion(options: UseSocialFabOptions, isMobile: boolean) {
  const { onClose, onOpen } = options;
  const [isExpanded, setIsExpanded] = useState(false);

  const close = useCallback(
    (trigger: string) => {
      setIsExpanded(false);
      onClose?.(trigger);
    },
    [onClose],
  );

  const open = useCallback(
    (trigger: string, device: string) => {
      setIsExpanded(true);
      onOpen?.(trigger, device);
    },
    [onOpen],
  );

  const handleToggle = useCallback(() => {
    const device = isMobile ? "mobile" : "desktop";
    if (isExpanded) close("tap_close");
    else open("tap", device);
  }, [isMobile, isExpanded, close, open]);

  const handleMouseEnter = useCallback(() => {
    if (!isMobile) open("hover", "desktop");
  }, [isMobile, open]);

  const handleMouseLeave = useCallback(() => {
    if (!isMobile) close("hover_leave");
  }, [isMobile, close]);

  return {
    close,
    handleMouseEnter,
    handleMouseLeave,
    handleToggle,
    isExpanded,
  };
}

function useShareMenu(
  onAction?: (actionId: string) => void,
  isMobile?: boolean,
) {
  const [showShareMenu, setShowShareMenu] = useState(false);

  const handleShareToggle = useCallback(() => {
    setShowShareMenu((previous) => {
      if (!previous) onAction?.("share");
      return !previous;
    });
  }, [onAction]);

  /* Hover and keyboard focus both open the menu. An open menu has already
   * reported `share`, so whichever comes second adds no further event. */
  const handleShareHover = useCallback(() => {
    if (!isMobile && !showShareMenu) {
      onAction?.("share");
      setShowShareMenu(true);
    }
  }, [isMobile, onAction, showShareMenu]);

  const handleShareLeave = useCallback(() => {
    if (!isMobile) {
      setShowShareMenu(false);
    }
  }, [isMobile]);

  const reset = useCallback(() => {
    setShowShareMenu(false);
  }, []);

  return {
    handleShareHover,
    handleShareLeave,
    handleShareToggle,
    reset,
    showShareMenu,
  };
}

/* Tracks a pointer press that starts inside the FAB, from `pointerdown` until
 * `pointerup` or `pointercancel` reaches the document, so a release outside
 * the FAB ends it too. Safari and macOS Firefox move no focus onto a pressed
 * button, so the press blurs the focused element with nothing taking focus.
 * The FAB must not read that as focus leaving, or it turns inert before the
 * button's `click` lands. */
function usePressInside() {
  const isPressed = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    const options = { capture: true, signal: controller.signal };
    const release = () => {
      isPressed.current = false;
    };
    document.addEventListener("pointerup", release, options);
    document.addEventListener("pointercancel", release, options);
    return () => {
      controller.abort();
    };
  }, []);

  const handlePointerDown = useCallback(() => {
    isPressed.current = true;
  }, []);

  return { handlePointerDown, isPressed };
}

export function useSocialFab(options: UseSocialFabOptions = {}) {
  const isMobile = useViewportBelow(768);
  const expansion = useExpansion(options, isMobile);
  const shareMenu = useShareMenu(options.onAction, isMobile);
  const { handlePointerDown, isPressed } = usePressInside();

  const close = useCallback(
    (trigger: string) => {
      expansion.close(trigger);
      shareMenu.reset();
    },
    [expansion, shareMenu],
  );
  const closeOnEscape = useCallback(() => {
    close("escape");
  }, [close]);
  /* WCAG 1.4.13: Escape closes a hover-opened panel without moving the pointer. */
  useEscapeKey(closeOnEscape, { enabled: expansion.isExpanded });

  /* Focus that leaves the FAB closes it; focus that moves between its buttons
   * does not. Neither does a focus loss to nothing during a press on the FAB.
   * A mobile panel closes by its own toggle and backdrop, and a closed panel
   * has nothing to close. */
  const handleBlur = useCallback(
    (event: FocusEvent<HTMLElement>) => {
      if (isMobile || !expansion.isExpanded) return;
      if (event.currentTarget.contains(event.relatedTarget)) return;
      if (event.relatedTarget === null && isPressed.current) return;
      close("blur");
    },
    [close, expansion.isExpanded, isMobile, isPressed],
  );

  return {
    close,
    handleBlur,
    handleMouseEnter: expansion.handleMouseEnter,
    handleMouseLeave: expansion.handleMouseLeave,
    handlePointerDown,
    handleShareHover: shareMenu.handleShareHover,
    handleShareLeave: shareMenu.handleShareLeave,
    handleShareToggle: shareMenu.handleShareToggle,
    handleToggle: expansion.handleToggle,
    state: {
      isExpanded: expansion.isExpanded,
      isMobile,
      showShareMenu: shareMenu.showShareMenu,
    },
  };
}
