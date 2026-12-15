import { useEffect } from "react";

import { useThree } from "@react-three/fiber";
import { create } from "@react-three/test-renderer";
import type { Camera } from "three";
import { describe, expect, it } from "vitest";

import { SceneHudAnchor } from "./scene-hud-anchor";
import { at } from "./test-support/fixtures";

const quarterTurn = Math.PI / 2;

function CameraProbe({
  onCamera,
}: {
  readonly onCamera: (camera: Camera) => void;
}): null {
  const camera = useThree((state) => state.camera);
  useEffect(() => {
    onCamera(camera);
  }, [camera, onCamera]);
  return null;
}

describe("SceneHudAnchor", () => {
  it("holds its children 1 m in front of the camera by default", async () => {
    const renderer = await create(
      <SceneHudAnchor>
        <mesh name="hud" />
      </SceneHudAnchor>,
      { camera: { position: [1, 2, 3], rotation: [0, quarterTurn, 0] } },
    );
    await renderer.advanceFrames(1, 0.016);
    const { position } = at(renderer.scene.children, 0).instance;
    expect(position.distanceTo({ x: 1, y: 2, z: 3 })).toBeCloseTo(1, 5);
    expect(position.x).toBeCloseTo(0, 5);
    expect(position.y).toBeCloseTo(2, 5);
    expect(position.z).toBeCloseTo(3, 5);
  });

  it("uses the distance it is given", async () => {
    const renderer = await create(
      <SceneHudAnchor distance={0.4}>
        <mesh />
      </SceneHudAnchor>,
      { camera: { position: [0, 0, 5] } },
    );
    await renderer.advanceFrames(1, 0.016);
    expect(at(renderer.scene.children, 0).instance.position.z).toBeCloseTo(
      4.6,
      5,
    );
  });

  it("follows the camera when it moves, and turns with it", async () => {
    const seen: Camera[] = [];
    const onCamera = (camera: Camera): void => {
      seen.push(camera);
    };
    const renderer = await create(
      <>
        <CameraProbe onCamera={onCamera} />
        <SceneHudAnchor>
          <mesh />
        </SceneHudAnchor>
      </>,
      { camera: { position: [0, 0, 5] } },
    );
    await renderer.advanceFrames(1, 0.016);
    const camera = at(seen, 0);
    camera.position.set(0, 0, 10);
    camera.rotation.set(0, quarterTurn, 0);
    await renderer.advanceFrames(1, 0.016);
    const hud = at(renderer.scene.children, 0).instance;
    expect(hud.position.x).toBeCloseTo(-1, 5);
    expect(hud.position.z).toBeCloseTo(10, 5);
    expect(hud.quaternion.y).toBeCloseTo(Math.sin(quarterTurn / 2), 5);
  });
});
