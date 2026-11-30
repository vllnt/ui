import * as React from "react";

/**
 * `asChild` for a part that builds its own structure around the caller's
 * children (a scroll area's viewport, a group's items). With `asChild`, the
 * single child element becomes the part's element, and that element's own
 * children become the content. Without it the children are the content.
 *
 * @param asChild - Whether the child element replaces the part's element.
 * @param children - The part's children.
 * @returns the `content` to place inside the part, and the `render` element
 * to hand to ui-sdk (absent without `asChild`).
 */
export function asChildRoot(
  asChild: boolean | undefined,
  children: React.ReactNode,
): {
  content: React.ReactNode;
  render?: React.ReactElement<Record<string, unknown>>;
} {
  if (
    asChild &&
    React.isValidElement<{ children?: React.ReactNode }>(children)
  ) {
    return {
      content: children.props.children,
      render: React.cloneElement(children, { children: undefined }),
    };
  }
  return { content: children };
}
