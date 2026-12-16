import { useEffect } from "react";

import { useThree } from "@react-three/fiber";

/**
 * What React Three Fiber does a moment after the first render: it connects
 * events to its own container, which moves drei `Html`'s default mount point.
 * @param props - Where to connect.
 * @param props.to - The element to connect events to.
 * @returns Nothing.
 */
export function ConnectEvents({ to }: { readonly to: HTMLElement }): null {
  const set = useThree((state) => state.set);
  useEffect(() => {
    set((state) => ({ events: { ...state.events, connected: to } }));
  }, [set, to]);
  return null;
}
