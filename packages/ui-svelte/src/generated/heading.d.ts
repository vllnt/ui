// Generated from the webRender definitions. Run pnpm renderers generate svelte.
import type { Component, Snippet } from "svelte";
import type { ClassValue, HTMLAttributes } from "svelte/elements";

export type HeadingProps = { children?: Snippet; class?: ClassValue | null; level?: 1 | "1" | 2 | "2" | 3 | "3" | 4 | "4" | 5 | "5" | 6 | "6"; ref?: HTMLHeadingElement | null; size?: 1 | "1" | 2 | "2" | 3 | "3" | 4 | "4" | 5 | "5" | 6 | "6" } & Omit<HTMLAttributes<HTMLHeadingElement>, "children" | "class" | "level" | "ref" | "size">;
declare const Heading: Component<HeadingProps, Record<string, never>, "ref">;
export default Heading;
