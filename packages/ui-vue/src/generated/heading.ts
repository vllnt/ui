// Generated from the webRender definitions. Run pnpm renderers generate vue.
import { defineComponent, h, normalizeClass, ref, type PropType } from "vue";
import { cn } from ".\u002frecipe-runtime.js";
const sizeClasses = {"1":"text-[length:var(--font-size-h1)] leading-[var(--line-height-h1)]","2":"text-[length:var(--font-size-h2)] leading-[var(--line-height-h2)]","3":"text-[length:var(--font-size-h3)] leading-[var(--line-height-h3)]","4":"text-[length:var(--font-size-h4)] leading-[var(--line-height-h4)]","5":"text-[length:var(--font-size-h5)] leading-[var(--line-height-h5)]","6":"text-[length:var(--font-size-h6)] leading-[var(--line-height-h6)]"};

export const Heading = defineComponent({
  name: "VllntHeading",
  inheritAttrs: false,
  props: {
    level: { type: [Number, String] as PropType<1 | "1" | 2 | "2" | 3 | "3" | 4 | "4" | 5 | "5" | 6 | "6">, validator: (value: unknown) => ["1","2","3","4","5","6"].includes(String(value)) },
    size: { type: [Number, String] as PropType<1 | "1" | 2 | "2" | 3 | "3" | 4 | "4" | 5 | "5" | 6 | "6">, validator: (value: unknown) => ["1","2","3","4","5","6"].includes(String(value)) },
  },
  setup(props, { attrs, expose, slots }) {
    const root = ref<HTMLHeadingElement | null>(null);
    expose({ root });
    return () => {
      const className = cn("font-[family-name:var(--font-display)] [font-weight:var(--font-weight-heading)] text-balance tracking-tight text-foreground", sizeClasses[props.size ?? props.level ?? 2], normalizeClass(attrs.class));
      return h(`h${props.level ?? 2}`, { ...attrs, class: className, ref: root }, slots.default?.());
    };
  },
});
