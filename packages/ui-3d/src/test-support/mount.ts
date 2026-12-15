import { act, create } from "@react-three/test-renderer";
import type { ReactNode } from "react";

type Mounted = {
  /** The element drei `Html` mounts its DOM under. */
  readonly container: HTMLElement;
  readonly renderer: Awaited<ReturnType<typeof create>>;
};

const mounted: Mounted[] = [];

/**
 * Renders a scene with the canvas inside a real DOM element. drei `Html`
 * mounts its DOM under the canvas's parent, and the test renderer's canvas
 * has none until you attach it.
 * @param tree - The scene.
 * @returns The container and the renderer.
 */
export async function mount(tree: ReactNode): Promise<Mounted> {
  const container = document.createElement("div");
  document.body.append(container);
  const renderer = await create(tree, {
    beforeReturn: (canvas) => {
      container.append(canvas);
    },
  });
  const entry = { container, renderer };
  mounted.push(entry);
  return entry;
}

/** Unmounts every scene `mount` made. Call it in `afterEach`. */
export async function unmountAll(): Promise<void> {
  await Promise.all(
    mounted.splice(0).map(async ({ container, renderer }) => {
      await act(async () => {
        await renderer.unmount();
      });
      container.remove();
    }),
  );
}
