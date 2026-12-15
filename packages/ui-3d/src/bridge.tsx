import type { ComponentType, ReactNode } from "react";

/**
 * A component that wraps what `ScenePanel` and `SceneA11yMirror` draw in the
 * DOM. drei `Html` mounts that DOM in a second React root, so context from
 * the app (a theme, an `IntentScope`) does not reach it. Pass a bridge that
 * provides the context again.
 * @example
 * const Bridge = ({ children }: { children: ReactNode }) => (
 *   <ThemeProvider attribute="class"><IntentScope>{children}</IntentScope></ThemeProvider>
 * );
 * <ScenePanel bridge={Bridge} node={node} size={[0.6, 0.4]} />
 */
export type SceneBridge = ComponentType<{ readonly children: ReactNode }>;

/**
 * The bridge to use when the app passes none. It adds nothing.
 * @param props - The children to pass through.
 * @param props.children - What to draw.
 * @returns The children.
 */
export function NoBridge({
  children,
}: {
  readonly children: ReactNode;
}): ReactNode {
  return children;
}
