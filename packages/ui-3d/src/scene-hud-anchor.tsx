import { useRef } from "react";

import { useFrame } from "@react-three/fiber";
import type { ReactElement, ReactNode } from "react";
import type { Camera, Group } from "three";

/** Metres in front of the camera. */
export const DEFAULT_HUD_DISTANCE = 1;

function follow(group: Group, camera: Camera, distance: number): void {
  group.position
    .set(0, 0, -distance)
    .applyQuaternion(camera.quaternion)
    .add(camera.position);
  group.quaternion.copy(camera.quaternion);
}

/**
 * Keeps its children in front of the camera, facing it, as the camera moves.
 * Use it for a heads-up display. The group moves every frame, so the
 * children's own placement is relative to the view.
 * @param props - The distance and what to draw.
 * @param props.children - three.js objects.
 * @param props.distance - Metres in front of the camera. Default 1.
 * @returns A group.
 * @example
 * <SceneHudAnchor distance={0.8}><mesh /></SceneHudAnchor>
 */
export function SceneHudAnchor({
  children,
  distance = DEFAULT_HUD_DISTANCE,
}: {
  readonly children?: ReactNode;
  readonly distance?: number;
}): ReactElement {
  const group = useRef<Group>(null);
  useFrame(({ camera }) => {
    if (group.current !== null) follow(group.current, camera, distance);
  });
  return <group ref={group}>{children}</group>;
}
