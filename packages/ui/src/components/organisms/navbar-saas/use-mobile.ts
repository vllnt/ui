"use client";

import { useViewportBelow } from "../../../lib/use-viewport-below";

export function useMobile() {
  return useViewportBelow(1024);
}
