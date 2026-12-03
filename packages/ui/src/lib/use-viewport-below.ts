"use client";

import { useEffect, useState } from "react";

/**
 * Whether the viewport is narrower than `maxWidth` pixels. The value follows
 * window resizes. The server and the first client render give `false`, and an
 * effect then reads the real width, so server and client HTML agree.
 *
 * @param maxWidth - the width in pixels from which the viewport stops counting
 * as narrow. A window as wide as `maxWidth` is not narrow.
 * @returns `true` while `window.innerWidth` is below `maxWidth`.
 * @example
 * const isPhone = useViewportBelow(768);
 */
export function useViewportBelow(maxWidth: number): boolean {
  const [isBelow, setIsBelow] = useState(false);

  useEffect(() => {
    const check = () => {
      setIsBelow(window.innerWidth < maxWidth);
    };

    check();
    window.addEventListener("resize", check);
    return () => {
      window.removeEventListener("resize", check);
    };
  }, [maxWidth]);

  return isBelow;
}
