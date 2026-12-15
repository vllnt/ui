// Generated from the webRender definitions. Run pnpm renderers generate vue.
import { cloneVNode, Comment, Fragment, isVNode, normalizeClass, normalizeStyle, Text, type Ref, type VNode } from "vue";

type Props = Record<string, unknown>;

/** The props Vue spells `onXxx`. */
function isHandler(key: string) {
  return /^on[^a-z]/.test(key);
}

/** The first element or component vnode of a slot, looking through fragments such as `v-for`. Comments and text are skipped. */
function firstElement(nodes: readonly unknown[]): VNode | undefined {
  for (const node of nodes) {
    if (!isVNode(node) || node.type === Comment || node.type === Text) continue;
    if (node.type !== Fragment) return node;
    const inner = firstElement(Array.isArray(node.children) ? node.children : []);
    if (inner) return inner;
  }
  return undefined;
}

/**
 * Merge the button's props into its child's the way the React renderer's slot does.
 * The child wins attributes, classes read button then child, styles merge with the child last,
 * and a handler on both runs the child's first.
 */
function mergeProps(root: Props, child: Props): Props {
  const merged: Props = { ...root, ...child };
  const classes = [normalizeClass(root.class), normalizeClass(child.class)].filter(Boolean).join(" ");
  if (classes) merged.class = classes;
  else delete merged.class;
  if (root.style !== undefined || child.style !== undefined) merged.style = normalizeStyle([root.style, child.style]);
  for (const key of Object.keys(root)) {
    if (isHandler(key) && key in child) merged[key] = [child[key], root[key]].flat();
  }
  return merged;
}

/**
 * Render the first element of a button's default slot as the button's own root, in place of the `<button>`.
 * Renders nothing when the slot holds no element.
 *
 * @param nodes - The result of calling the default slot.
 * @param rootProps - The props the button would have put on its `<button>`.
 * @param root - The ref that holds the rendered root element.
 * @returns The child with the merged props, or `null`.
 */
export function slotRoot(nodes: readonly unknown[] | undefined, rootProps: Props, root: Ref<HTMLElement | null>) {
  const child = firstElement(nodes ?? []);
  if (!child) return null;
  const cloned = cloneVNode(child, { ref: root }, true);
  cloned.props = mergeProps(rootProps, child.props ?? {});
  return cloned;
}
