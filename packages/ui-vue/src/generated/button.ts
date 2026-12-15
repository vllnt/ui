// Generated from the webRender definitions. Run pnpm renderers generate vue.
import { defineComponent, h, normalizeClass, ref, type PropType } from "vue";
import { cn, cva } from ".\u002frecipe-runtime.js";
import { slotRoot } from ".\u002fslot.js";
const styles = cva("relative ui-hit-area inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0", {"defaultVariants":{"size":"default","variant":"default"},"variants":{"size":{"default":"h-10 px-4 py-2","icon":"size-10","icon-lg":"size-11","lg":"h-11 rounded-md px-8","sm":"h-9 rounded-md px-3"},"variant":{"default":"bg-primary text-primary-foreground hover:bg-primary\u002f90","destructive":"bg-destructive text-destructive-foreground hover:bg-destructive\u002f90","ghost":"hover:bg-accent hover:text-accent-foreground","link":"text-primary underline-offset-4 hover:underline","outline":"border border-input bg-background hover:bg-accent hover:text-accent-foreground","secondary":"bg-secondary text-secondary-foreground hover:bg-secondary\u002f80"}}});

export const Button = defineComponent({
  name: "VllntButton",
  inheritAttrs: false,
  props: {
    disabled: { type: Boolean, default: false },
    size: { type: String as PropType<"default" | "icon" | "icon-lg" | "lg" | "sm"> },
    variant: { type: String as PropType<"default" | "destructive" | "ghost" | "link" | "outline" | "secondary" | "unstyled"> },
    asChild: { type: Boolean, default: false },
    type: { type: String as PropType<"button" | "submit" | "reset"> },
  },
  setup(props, { attrs, expose, slots }) {
    const root = ref<HTMLElement | null>(null);
    expose({ root });
    return () => {
      const { class: userClass, ...forwarded } = attrs;
      const className = normalizeClass(userClass);
      const classes = props.variant === "unstyled" ? cn(className) : cn(styles({ size: props.size, variant: props.variant }), className);
      const rootProps = {
        ...forwarded,
        ...(classes ? { class: classes } : {}),
        disabled: props.disabled ? "" : undefined,
        type: props.type,
      };
      if (props.asChild) return slotRoot(slots.default?.(), rootProps, root);
      return h("button", { ...rootProps, type: props.type ?? "button", ref: root }, slots.default?.());
    };
  },
});
