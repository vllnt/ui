import { type RefObject, useMemo } from "react";

import { useThree } from "@react-three/fiber";

/**
 * A fixed mount point for drei `Html`: the canvas's parent element.
 *
 * Without it, `Html` mounts under the canvas's parent on the first render and
 * under `events.connected` once React Three Fiber has set it. That moves the
 * mount point, so `Html` unmounts its React root and builds a new one in the
 * same element. React 19 logs "Attempted to synchronously unmount a root while
 * React was already rendering", and the first panel can come out empty.
 * @returns A ref to the canvas's parent, or `undefined` while it has none.
 */
export function useHtmlPortal(): RefObject<HTMLElement> | undefined {
  const parent = useThree((state) => state.gl.domElement.parentElement);
  return useMemo(() => (parent ? { current: parent } : undefined), [parent]);
}
