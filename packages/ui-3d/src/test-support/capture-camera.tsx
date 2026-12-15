import { useEffect } from "react";

import { useThree } from "@react-three/fiber";
import type { Camera } from "three";

/**
 * Hands the scene's camera to a test. The test renderer's own handle has no
 * camera, and a test that turns the camera away needs one.
 * @param props - Where to report.
 * @param props.onCamera - Called with the scene's camera.
 * @returns Nothing.
 */
export function CaptureCamera({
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
