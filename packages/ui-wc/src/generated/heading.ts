// Generated from the webRender definitions. Run pnpm renderers generate wc.
import { element } from ".\u002felement.js";
import { cn } from ".\u002frecipe-runtime.js";
const sizeClasses = {"1":"text-[length:var(--font-size-h1)] leading-[var(--line-height-h1)]","2":"text-[length:var(--font-size-h2)] leading-[var(--line-height-h2)]","3":"text-[length:var(--font-size-h3)] leading-[var(--line-height-h3)]","4":"text-[length:var(--font-size-h4)] leading-[var(--line-height-h4)]","5":"text-[length:var(--font-size-h5)] leading-[var(--line-height-h5)]","6":"text-[length:var(--font-size-h6)] leading-[var(--line-height-h6)]"};

export interface HeadingProperties {
  level: 1 | 2 | 3 | 4 | 5 | 6 | undefined;
  size: 1 | 2 | 3 | 4 | 5 | 6 | undefined;
}

export interface HeadingElement extends HTMLElement, HeadingProperties {
  readonly root: HTMLHeadingElement | null;
}

declare global {
  interface HTMLElementTagNameMap {
    "vllnt-heading": HeadingElement;
  }
}

export const defineHeading = element<HeadingProperties>("vllnt-heading", {"level":[1,2,3,4,5,6],"size":[1,2,3,4,5,6]}, {
  tag_: (props) => `h${props.level ?? 2}`,
  classes_: ({ size, level }, className) => ({
    rootClass_: cn("font-[family-name:var(--font-display)] [font-weight:var(--font-weight-heading)] text-balance tracking-tight text-foreground", sizeClasses[size ?? level ?? 2], className),
  }),
});
