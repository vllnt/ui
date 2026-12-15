import { Children, isValidElement, useLayoutEffect, useRef } from "react";

import { type ScenePlacement, sortByDepth } from "@vllnt/ui-core/scene";
import type { ReactElement, ReactNode } from "react";
import { type Group, Material, Mesh, type Object3D } from "three";

/** What a child without a `node` counts as: the back layer. */
const backLayer: ScenePlacement = { position: [0, 0, 0] };

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null;
}

function isPlacement(value: unknown): value is ScenePlacement {
  return isRecord(value) && Array.isArray(value.position);
}

/** The placement of a scene element such as `ScenePanel` or `SceneLabel`: `props.node.placement`. */
function placementOf(child: ReactNode): ScenePlacement {
  if (!isValidElement(child) || !isRecord(child.props)) return backLayer;
  const { node } = child.props;
  return isRecord(node) && isPlacement(node.placement)
    ? node.placement
    : backLayer;
}

function writeNoDepth(object: Object3D): void {
  if (!(object instanceof Mesh)) return;
  const material: unknown = object.material;
  [material].flat().forEach((each) => {
    if (each instanceof Material) each.depthWrite = false;
  });
}

/**
 * Draws scene elements as layers, back to front by the depth of each node's
 * placement (`sortByDepth`; equal depths keep their order). Each layer gets a
 * higher `renderOrder` than the one behind it, and the meshes inside stop
 * writing depth, so a nearer translucent layer blends over a farther one at
 * any camera angle. Pass it elements such as `SceneLabel` and `ScenePanel`.
 * An element without a `node` counts as the back layer. Check scenes that
 * come from an agent with `validateSceneSpec` first.
 * @param props - The layers.
 * @param props.children - Scene elements.
 * @returns A group.
 * @example
 * <SceneLayerStack>
 *   <SceneLabel node={front}><mesh /></SceneLabel>
 *   <SceneLabel node={back}><mesh /></SceneLabel>
 * </SceneLayerStack>
 */
export function SceneLayerStack({
  children,
}: {
  readonly children: ReactNode;
}): ReactElement {
  const group = useRef<Group>(null);
  const layers = sortByDepth(
    Children.toArray(children).map((child) => ({
      child,
      placement: placementOf(child),
    })),
  );
  useLayoutEffect(() => {
    group.current?.traverse(writeNoDepth);
  });
  return (
    <group ref={group}>
      {layers.map(({ child }, index) => (
        <group
          key={(isValidElement(child) ? child.key : null) ?? index}
          renderOrder={index}
        >
          {child}
        </group>
      ))}
    </group>
  );
}
