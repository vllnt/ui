// Generated from the webRender definitions. Run pnpm renderers generate svelte.
import type { Component, Snippet } from "svelte";
import type { ClassValue, HTMLAttributes, HTMLButtonAttributes } from "svelte/elements";

export type ButtonChildProps = HTMLAttributes<HTMLElement> & { disabled?: "" };
export type ButtonProps = { asChild?: boolean; child?: Snippet<[{ props: ButtonChildProps }]>; children?: Snippet; class?: ClassValue | null; disabled?: boolean; ref?: HTMLButtonElement | null; size?: "default" | "icon" | "icon-lg" | "lg" | "sm"; type?: "button" | "submit" | "reset"; variant?: "default" | "destructive" | "ghost" | "link" | "outline" | "secondary" | "unstyled" } & Omit<HTMLButtonAttributes, "asChild" | "child" | "children" | "class" | "disabled" | "ref" | "size" | "type" | "variant">;
declare const Button: Component<ButtonProps, Record<string, never>, "ref">;
export default Button;
