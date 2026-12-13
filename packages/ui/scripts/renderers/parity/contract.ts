import type { definition } from "../../../src/components/atoms/badge/badge.definition.ts";
import type { DefinitionArguments } from "../../../src/lib/component-definition.ts";

export type BadgeArgs = DefinitionArguments<typeof definition.contract> & {
  className?: string;
  attrs?: Readonly<Record<string, string>>;
};

export type BadgeInput = BadgeArgs & { children: string };

export type Fixture = {
  id: string;
  input: BadgeInput;
  group?: { id: string; layout?: "stack" };
  sentence?: readonly [string, string];
  expect?: {
    readonly classes?: readonly string[];
    readonly withoutClasses?: readonly string[];
    readonly contains?: readonly string[];
    readonly withoutSelectors?: readonly string[];
  };
  update?: { input: BadgeInput; referenceText: string };
  referenceText?: string;
};

/** Each consumer owns its mounting container's contents and returns the semantic root. */
export type RendererAdapter<Props> = {
  mount(container: HTMLElement, props: Props): HTMLElement | Promise<HTMLElement>;
  update(container: HTMLElement, props: Props): HTMLElement | Promise<HTMLElement>;
  unmount(container: HTMLElement): void | Promise<void>;
};

export type Consumer = {
  sha: string;
  target: string;
  url: string;
  packageSha256: string;
};

declare global {
  interface Window {
    rendererAdapter: RendererAdapter<BadgeInput>;
  }
}

export type AdditionalInput = {
  component: "heading" | "button";
  children: string;
  level?: 1 | 2 | 3 | 4 | 5 | 6;
  headingSize?: 1 | 2 | 3 | 4 | 5 | 6;
  size?: "default" | "icon" | "icon-lg" | "lg" | "sm";
  variant?: "default" | "destructive" | "ghost" | "link" | "outline" | "secondary" | "unstyled";
  attrs?: Record<string, string>;
  className?: string;
  link?: boolean;
  disabled?: boolean;
};

declare global {
  interface Window {
    rendererAdditional: RendererAdapter<AdditionalInput>;
  }
}
