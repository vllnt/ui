import * as React from "react";

import { closeAs } from "./toast-records";
import { dismissEverywhere, queuedToasts } from "./toast-routing";

type Timer = ReturnType<typeof setTimeout>;

function closeAfter({ duration, id }: { duration: number; id: string }): Timer {
  return setTimeout(() => {
    closeAs(id, "auto");
    dismissEverywhere(id);
  }, duration);
}

function timersForHiddenPage(): Timer[] {
  return document.visibilityState === "hidden"
    ? queuedToasts()
        .filter(({ duration }) => Number.isFinite(duration))
        .map((toast) => closeAfter(toast))
    : [];
}

/**
 * Sonner kept counting down on a hidden page unless the `Toaster` set
 * `pauseWhenPageIsHidden`. ui-sdk always pauses the toasts of a hidden page, so
 * this hook closes each toast once its full duration has passed since the page
 * went out of sight. A toast shown on a hidden page waits for the page to come
 * back.
 */
function useCloseWhileHidden(enabled: boolean): void {
  React.useEffect(() => {
    let timers: Timer[] = [];
    const stop = (): void => {
      timers.forEach((timer) => {
        clearTimeout(timer);
      });
      timers = [];
    };
    const onVisibilityChange = (): void => {
      stop();
      timers = enabled ? timersForHiddenPage() : [];
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      stop();
    };
  }, [enabled]);
}

export { useCloseWhileHidden };
