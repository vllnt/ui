import { Html } from "@react-three/drei";
import type { SceneNode } from "@vllnt/ui-core/scene";
import type { ReactElement, ReactNode } from "react";

import { NoBridge, type SceneBridge } from "./bridge";
import { useHtmlPortal } from "./html-portal";
import { Placed } from "./placed";

/** One CSS pixel is one millimetre, the scale `depthOffset` assumes. */
const PIXELS_PER_METRE = 1000;
/** drei draws `400 / distanceFactor` pixels per metre. */
const DISTANCE_FACTOR = 400 / PIXELS_PER_METRE;

export type ScenePanelProps = {
  /** See `SceneBridge`. Default: none, so context from the app does not reach the children. */
  readonly bridge?: SceneBridge;
  /** DOM, drawn with drei `Html transform`. */
  readonly children?: ReactNode;
  readonly node: Pick<SceneNode, "id" | "label" | "placement">;
  /** Width and height in metres. */
  readonly size: readonly [width: number, height: number];
};

/**
 * A flat panel of real DOM placed in the scene. Focus order, ARIA and text
 * work as on a page. The DOM sits in a second React root and is not drawn in
 * an immersive headset session.
 * @param props - The node, its size and its children.
 * @param props.bridge - Provides the app's context inside the panel.
 * @param props.children - The DOM to draw.
 * @param props.node - Where the panel goes, and its name.
 * @param props.size - Width and height in metres.
 * @returns A group holding the panel.
 * @example
 * <ScenePanel node={node} size={[0.6, 0.4]}><button type="button">Save</button></ScenePanel>
 */
export function ScenePanel({
  bridge: Bridge = NoBridge,
  children,
  node,
  size,
}: ScenePanelProps): ReactElement {
  const [width, height] = size;
  const portal = useHtmlPortal();
  return (
    <Placed placement={node.placement}>
      <Html center distanceFactor={DISTANCE_FACTOR} portal={portal} transform>
        <section
          aria-label={node.label}
          data-scene-node={node.id}
          style={{
            height: height * PIXELS_PER_METRE,
            width: width * PIXELS_PER_METRE,
          }}
        >
          <Bridge>{children}</Bridge>
        </section>
      </Html>
    </Placed>
  );
}
