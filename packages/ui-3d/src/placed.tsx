import { Billboard } from "@react-three/drei";
import { depthOffset, type ScenePlacement } from "@vllnt/ui-core/scene";
import type { ReactElement, ReactNode } from "react";

type PlacedProps = {
  /** Turns the children to face the camera. Default: the placement's `billboard`. */
  readonly billboard?: boolean;
  readonly children?: ReactNode;
  readonly placement: ScenePlacement;
};

/**
 * Puts children where a `ScenePlacement` says: position, rotation, and the
 * depth layer as a push toward the viewer along the group's own z axis, so a
 * rotated panel still moves toward whoever looks at its face.
 * @param props - The placement and its children.
 * @param props.billboard - Turn the children to face the camera.
 * @param props.children - What to place.
 * @param props.placement - Where.
 * @returns A group.
 */
export function Placed({
  billboard,
  children,
  placement,
}: PlacedProps): ReactElement {
  const { depth = "z-0", position, rotation = [0, 0, 0] } = placement;
  const layer = <group position={[0, 0, depthOffset(depth)]}>{children}</group>;
  return (billboard ?? placement.billboard) === true ? (
    <Billboard position={[...position]}>{layer}</Billboard>
  ) : (
    <group position={[...position]} rotation={[...rotation]}>
      {layer}
    </group>
  );
}
