// Generated from the webRender definitions. Run pnpm renderers generate wc.
import { element } from ".\u002felement.js";
import { resolveBadgeStyles } from ".\u002frecipe-runtime.js";

export interface BadgeProperties {
  border: "none" | "strong" | undefined;
  dot: boolean;
  size: "default" | "header" | "inline" | "sm" | undefined;
  tone: "neutral" | "primary" | "info" | "success" | "warning" | "danger" | "solid" | "danger-tint" | "danger-solid" | undefined;
  variant: "default" | "destructive" | "outline" | "secondary" | "soft" | undefined;
}

export interface BadgeElement extends HTMLElement, BadgeProperties {
  readonly root: HTMLSpanElement | null;
}

declare global {
  interface HTMLElementTagNameMap {
    "vllnt-badge": BadgeElement;
  }
}

export const defineBadge = element<BadgeProperties>("vllnt-badge", {"border":["none","strong"],"dot":null,"size":["default","header","inline","sm"],"tone":["neutral","primary","info","success","warning","danger","solid","danger-tint","danger-solid"],"variant":["default","destructive","outline","secondary","soft"]}, {
  tag: () => "span",
  classes: (props, className) => resolveBadgeStyles({ ...props, className }),
  leading: {"tag":"span","attrs":{"aria-hidden":"true","data-badge-dot":""}},
});
