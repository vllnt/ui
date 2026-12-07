import type { ReactNode } from "react";

import { named } from "../../../lib/named";
import { resolveLabels } from "../../../lib/resolve-labels";
import { cn } from "../../../lib/utils";

/**
 * Localizable strings.
 *
 * @public
 */
export type RightDockLabels = {
  /** Accessible name of the scrolling body. Defaults to `"Panel content"`. */
  region?: string;
};

const DEFAULT_LABELS = {
  region: "Panel content",
} as const satisfies Required<RightDockLabels>;

export type RightDockProps = React.ComponentPropsWithoutRef<"aside"> & {
  footer?: ReactNode;
  header?: ReactNode;
  /** Localizable strings. A key left out keeps its English default. */
  labels?: RightDockLabels;
  title?: ReactNode;
};

const RightDock = /* @__PURE__ */ named(
  "RightDock",
  ({
    children,
    className,
    footer,
    header,
    labels,
    ref,
    title,
    ...props
  }: RightDockProps & { ref?: React.Ref<HTMLElement> }) => (
    <aside
      className={cn(
        "flex h-full min-w-[18rem] max-w-[24rem] shrink-0 flex-col border-l border-border bg-background",
        className,
      )}
      ref={ref}
      {...props}
    >
      {header || title ? (
        <div className="border-b border-border/60 px-4 py-3">
          {title ? (
            <div className="text-sm font-medium text-foreground">{title}</div>
          ) : null}
          {header ? <div className="mt-2">{header}</div> : null}
        </div>
      ) : null}
      {/* Always a tab stop, so keyboard users can scroll it with the arrow
          keys when nothing inside is focusable (WCAG 2.1.1). */}
      <div
        aria-label={resolveLabels(DEFAULT_LABELS, labels).region}
        className="flex-1 overflow-auto p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        role="region"
        tabIndex={0}
      >
        {children}
      </div>
      {footer ? (
        <div className="border-t border-border/60 p-4">{footer}</div>
      ) : null}
    </aside>
  ),
);

export { RightDock };
