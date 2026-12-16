// Generated from the webRender definitions. Run pnpm renderers generate vue.
import { defineComponent, h, normalizeClass, ref, type PropType } from "vue";
import { resolveBadgeStyles } from ".\u002frecipe-runtime.js";

export const Badge = defineComponent({
  name: "VllntBadge",
  inheritAttrs: false,
  props: {
    border: { type: String as PropType<"none" | "strong"> },
    dot: { type: Boolean, default: false },
    size: { type: String as PropType<"default" | "header" | "inline" | "sm"> },
    tone: { type: String as PropType<"neutral" | "primary" | "info" | "success" | "warning" | "danger" | "solid" | "danger-tint" | "danger-solid"> },
    variant: { type: String as PropType<"default" | "destructive" | "outline" | "secondary" | "soft"> },
  },
  setup(props, { attrs, expose, slots }) {
    const root = ref<HTMLSpanElement | null>(null);
    expose({ root });
    return () => {
      const { rootClass, dotClass } = resolveBadgeStyles({ ...props, className: normalizeClass(attrs.class) });
      const decoration = dotClass === undefined ? [] : [h("span", { ...{"aria-hidden":"true","data-badge-dot":""}, class: dotClass })];
      return h("span", { ...attrs, class: rootClass, ref: root }, [...decoration, ...(slots.default?.() ?? [])]);
    };
  },
});
