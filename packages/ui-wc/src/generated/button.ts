// Generated from the webRender definitions. Run pnpm renderers generate wc.
import { element } from ".\u002felement.js";
import { cn, cva } from ".\u002frecipe-runtime.js";
const styles = cva("relative ui-hit-area inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0", {"defaultVariants":{"size":"default","variant":"default"},"variants":{"size":{"default":"h-10 px-4 py-2","icon":"size-10","icon-lg":"size-11","lg":"h-11 rounded-md px-8","sm":"h-9 rounded-md px-3"},"variant":{"default":"bg-primary text-primary-foreground hover:bg-primary\u002f90","destructive":"bg-destructive text-destructive-foreground hover:bg-destructive\u002f90","ghost":"hover:bg-accent hover:text-accent-foreground","link":"text-primary underline-offset-4 hover:underline","outline":"border border-input bg-background hover:bg-accent hover:text-accent-foreground","secondary":"bg-secondary text-secondary-foreground hover:bg-secondary\u002f80"}}});

export interface ButtonProperties {
  disabled: boolean;
  size: "default" | "icon" | "icon-lg" | "lg" | "sm" | undefined;
  variant: "default" | "destructive" | "ghost" | "link" | "outline" | "secondary" | "unstyled" | undefined;
  asChild: boolean;
  type: "button" | "submit" | "reset" | undefined;
}

export interface ButtonElement extends HTMLElement, ButtonProperties {
  readonly root: HTMLElement | null;
}

declare global {
  interface HTMLElementTagNameMap {
    "vllnt-button": ButtonElement;
  }
}

export const defineButton = element<ButtonProperties>("vllnt-button", {"disabled":null,"size":["default","icon","icon-lg","lg","sm"],"variant":["default","destructive","ghost","link","outline","secondary","unstyled"],"asChild":null,"type":["button","submit","reset"]}, {
  tag_: () => "button",
  classes_: ({ size, variant }, className) => ({
    rootClass_: variant === "unstyled" ? cn(className) : cn(styles({ size, variant }), className),
  }),
  button_: {"slotProp_":"asChild","mirror_":["disabled","type","form","name","value","title","popovertarget","popovertargetaction","commandfor","command","formaction","formmethod","formenctype","formnovalidate","formtarget","autofocus","aria-label","aria-labelledby","aria-describedby","aria-description","aria-pressed","aria-expanded","aria-haspopup","aria-controls","aria-current","aria-disabled","aria-hidden","aria-keyshortcuts","aria-roledescription","aria-details"],"defaultType_":"button","nestedPrefix_":"vllnt-","nestedWarning_":"\u003cvllnt-button as-child\u003e cannot use another vllnt-* element as its root. It renders its own \u003cbutton\u003e around it."},
});
