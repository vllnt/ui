import type { SceneNode } from "@vllnt/ui-core/scene";
import type { ReactElement, ReactNode } from "react";

import { Placed } from "./placed";

/**
 * A label that always faces the camera. The children are three.js objects
 * (mesh text, a sprite), so a label also draws inside an immersive headset
 * session, where DOM does not. The app supplies the mesh text.
 * @param props - The node and what to draw.
 * @param props.children - three.js objects.
 * @param props.node - Where the label goes.
 * @returns A billboard group.
 * @example
 * <SceneLabel node={node}><Text fontSize={0.05}>{node.label}</Text></SceneLabel>
 */
export function SceneLabel({
  children,
  node,
}: {
  readonly children: ReactNode;
  readonly node: SceneNode;
}): ReactElement {
  return (
    <Placed billboard placement={node.placement}>
      {children}
    </Placed>
  );
}
