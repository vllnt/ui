// Generated from the webRender definitions. Run pnpm renderers generate svelte.
import type { Component, Snippet } from "svelte";
import type { ClassValue, HTMLAttributes } from "svelte/elements";

export type BadgeProps = { border?: "none" | "strong"; children?: Snippet; class?: ClassValue | null; dot?: boolean; ref?: HTMLSpanElement | null; size?: "default" | "header" | "inline" | "sm"; tone?: "neutral" | "primary" | "info" | "success" | "warning" | "danger" | "solid" | "danger-tint" | "danger-solid"; variant?: "default" | "destructive" | "outline" | "secondary" | "soft" } & Omit<HTMLAttributes<HTMLSpanElement>, "border" | "children" | "class" | "dot" | "ref" | "size" | "tone" | "variant">;
declare const Badge: Component<BadgeProps, Record<string, never>, "ref">;
export default Badge;
