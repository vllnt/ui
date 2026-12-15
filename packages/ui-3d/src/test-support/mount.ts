import { act, create } from "@react-three/test-renderer";
import type { ReactNode } from "react";

type Mounted = {
  /** The element drei `Html` mounts its DOM under. */
  readonly container: HTMLElement;
  readonly renderer: Awaited<ReturnType<typeof create>>;
};

type Camera = NonNullable<Parameters<typeof create>[1]>["camera"];

const mounted: Mounted[] = [];

/**
 * Renders a scene with the canvas inside a real DOM element. drei `Html`
 * mounts its DOM under the canvas's parent, and the test renderer's canvas
 * has none until you attach it.
 * @param tree - The scene.
 * @param camera - Where the camera starts. Default: the renderer's own.
 * @returns The container and the renderer.
 */
export async function mount(
  tree: ReactNode,
  camera?: Camera,
): Promise<Mounted> {
  const container = document.createElement("div");
  document.body.append(container);
  const renderer = await create(tree, {
    beforeReturn: (canvas) => {
      container.append(canvas);
    },
    camera,
  });
  const entry = { container, renderer };
  mounted.push(entry);
  return entry;
}

/**
 * Unmounts every scene `mount` made, one after the other. Call it in
 * `afterEach`. Two `act` calls at once leave React's act queue broken for the
 * next test, so these never overlap.
 */
export async function unmountAll(): Promise<void> {
  const next = mounted.shift();
  if (next === undefined) return;
  await act(async () => {
    await next.renderer.unmount();
  });
  next.container.remove();
  await unmountAll();
}
