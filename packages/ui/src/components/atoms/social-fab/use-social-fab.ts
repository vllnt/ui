"use client";

import {
  type FocusEvent,
  type MouseEvent as ReactMouseEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { useEscapeKey } from "../../../lib/use-escape-key";
import { useEventCallback } from "../../../lib/use-event-callback";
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

  const handleMouseEnter = () => {
    if (!isMobile) open("hover", "desktop");
  };

  const handleMouseLeave = () => {
    if (!isMobile) close("hover_leave");
  };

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

export function useSocialFab(options: UseSocialFabOptions = {}) {
  const isMobile = useViewportBelow(768);
  const expansion = useExpansion(options, isMobile);
  const shareMenu = useShareMenu(options.onAction, isMobile);
  const releasePress = useRef<() => void>(undefined);

  useEffect(() => () => releasePress.current?.(), []);

  const close = (trigger: string) => {
    expansion.close(trigger);
    shareMenu.reset();
  };

  /* Pointer capture can deliver a release to the FAB after the pointer leaves.
   * On desktop, the normal hover-leave handler covers uncaptured releases. */
  const closeOnDragOut = useEventCallback(
    (event: MouseEvent, root: HTMLElement) => {
      if (!expansion.isExpanded) return;
      if (!isMobile && !event.composedPath().includes(root)) return;

      const { bottom, left, right, top } = root.getBoundingClientRect();
      const { clientX, clientY } = event;
      if (
        clientX < left ||
        clientX >= right ||
        clientY < top ||
        clientY >= bottom
      ) {
        close("drag_out");
      }
    },
  );

  /* A touch tap can deliver mousedown after pointerup. Track that mouse
   * press for its own lifetime so the focus change cannot swallow the click. */
  const handlePress = ({
    currentTarget,
    nativeEvent,
  }: ReactMouseEvent<HTMLElement>) => {
    if (releasePress.current) return;

    const ownerDocument = currentTarget.ownerDocument;
    const pointerId =
      "pointerId" in nativeEvent ? nativeEvent.pointerId : undefined;
    const controller = new AbortController();
    const options = { capture: true, signal: controller.signal };
    const release = (event?: MouseEvent) => {
      if (event && "pointerId" in event && event.pointerId !== pointerId)
        return;
      controller.abort();
      releasePress.current = undefined;

      if (event?.type === "pointerup") {
        closeOnDragOut(event, currentTarget);
      }
    };
    releasePress.current = release;

    const releaseEvents: ("mouseup" | "pointercancel" | "pointerup")[] =
      pointerId === undefined ? ["mouseup"] : ["pointerup", "pointercancel"];
    releaseEvents.forEach((type) => {
      ownerDocument.addEventListener(type, release, options);
    });
  };

  /* WCAG 1.4.13: Escape closes a hover-opened panel without moving the pointer. */
  useEscapeKey(
    () => {
      close("escape");
    },
    { enabled: expansion.isExpanded },
  );

  /* Focus that leaves the FAB closes it; focus that moves between its buttons
   * does not. Neither does a focus loss to nothing during a press on the FAB.
   * Mobile focus changes do not dismiss the panel. */
  const handleBlur = (event: FocusEvent<HTMLElement>) => {
    if (isMobile || !expansion.isExpanded) return;
    const next = event.relatedTarget;
    if (event.currentTarget.contains(next) || (!next && releasePress.current)) {
      return;
    }
    close("blur");
  };

  return {
    close,
    handleBlur,
    handleMouseEnter: expansion.handleMouseEnter,
    handleMouseLeave: expansion.handleMouseLeave,
    handlePress,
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
