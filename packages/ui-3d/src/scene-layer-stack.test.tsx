import { create } from "@react-three/test-renderer";
import type { ReactNode } from "react";
import { type Material, Mesh, MeshBasicMaterial, type Object3D } from "three";
import { describe, expect, it } from "vitest";

import { SceneLabel } from "./scene-label";
import { SceneLayerStack } from "./scene-layer-stack";
import { at, node } from "./test-support/fixtures";

/** The `renderOrder` of the layer group that holds `object`: the child of `stack` on its way up. */
function layerOf(object: Object3D, stack: Object3D): number {
  const { parent, renderOrder } = object;
  return parent === null || parent === stack
    ? renderOrder
    : layerOf(parent, stack);
}

async function draw(
  tree: ReactNode,
): Promise<{ meshes: readonly Mesh[]; names: readonly string[] }> {
  const renderer = await create(tree);
  const stack = at(renderer.scene.children, 0);
  const meshes = renderer.scene
    .findAllByType("Mesh")
    .flatMap(({ instance }) => (instance instanceof Mesh ? [instance] : []));
  const names = [...meshes]
    .sort((a, b) => layerOf(a, stack.instance) - layerOf(b, stack.instance))
    .map(({ name }) => name);
  return { meshes, names };
}

describe("SceneLayerStack order", () => {
  it("draws layers back to front, whatever order they were written in", async () => {
    const { names } = await draw(
      <SceneLayerStack>
        <SceneLabel node={node("front", "z-3")}>
          <mesh name="front" />
        </SceneLabel>
        <SceneLabel node={node("back", "z-0")}>
          <mesh name="back" />
        </SceneLabel>
        <SceneLabel node={node("middle", "z-1")}>
          <mesh name="middle" />
        </SceneLabel>
      </SceneLayerStack>,
    );
    expect(names).toEqual(["back", "middle", "front"]);
  });

  it("keeps the written order within one depth", async () => {
    const { names } = await draw(
      <SceneLayerStack>
        <SceneLabel node={node("first", "z-2")}>
          <mesh name="first" />
        </SceneLabel>
        <SceneLabel node={node("second", "z-2")}>
          <mesh name="second" />
        </SceneLabel>
        <SceneLabel node={node("behind", "z-0")}>
          <mesh name="behind" />
        </SceneLabel>
      </SceneLayerStack>,
    );
    expect(names).toEqual(["behind", "first", "second"]);
  });

  it("counts an element with no node as the back layer", async () => {
    const { names } = await draw(
      <SceneLayerStack>
        <SceneLabel node={node("label", "z-1")}>
          <mesh name="label" />
        </SceneLabel>
        <mesh name="bare" />
      </SceneLayerStack>,
    );
    expect(names).toEqual(["bare", "label"]);
  });
});

describe("SceneLayerStack layers", () => {
  it("gives each layer a higher render order than the one behind it", async () => {
    const renderer = await create(
      <SceneLayerStack>
        <SceneLabel node={node("a", "z-4")}>
          <mesh />
        </SceneLabel>
        <SceneLabel node={node("b", "z-0")}>
          <mesh />
        </SceneLabel>
      </SceneLayerStack>,
    );
    const orders = at(renderer.scene.children, 0).children.map(
      ({ instance }) => instance.renderOrder,
    );
    expect(orders).toEqual([0, 1]);
  });

  it("stops every mesh inside from writing depth", async () => {
    const { meshes } = await draw(
      <SceneLayerStack>
        <SceneLabel node={node("a", "z-1")}>
          <mesh>
            <meshBasicMaterial />
          </mesh>
        </SceneLabel>
        <SceneLabel node={node("b", "z-3")}>
          <mesh>
            <meshBasicMaterial />
          </mesh>
        </SceneLabel>
      </SceneLayerStack>,
    );
    const writes = meshes.flatMap(({ material }) =>
      [material].flat().map(({ depthWrite }) => depthWrite),
    );
    expect(writes).toEqual([false, false]);
  });
});

function stackOf(material: Material): ReactNode {
  return (
    <SceneLayerStack>
      <SceneLabel node={node("a", "z-1")}>
        <mesh material={material} />
      </SceneLabel>
    </SceneLayerStack>
  );
}

describe("SceneLayerStack depth writes", () => {
  it("gives a material back the depthWrite it had once the stack is gone", async () => {
    const shared = new MeshBasicMaterial();
    const renderer = await create(stackOf(shared));
    expect(shared.depthWrite).toBe(false);
    await renderer.update(<group />);
    expect(shared.depthWrite).toBe(true);
  });

  it("leaves a material that never wrote depth not writing it", async () => {
    const quiet = new MeshBasicMaterial({ depthWrite: false });
    const renderer = await create(stackOf(quiet));
    await renderer.update(<group />);
    expect(quiet.depthWrite).toBe(false);
  });

  it("keeps a material off depth across renders of the stack", async () => {
    const shared = new MeshBasicMaterial();
    const renderer = await create(stackOf(shared));
    await renderer.update(stackOf(shared));
    expect(shared.depthWrite).toBe(false);
    await renderer.update(<group />);
    expect(shared.depthWrite).toBe(true);
  });
});
