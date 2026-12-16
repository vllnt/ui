import { FOCUS_RING } from "../../../lib/focus-ring";
import { HIT_AREA } from "../../../lib/hit-area";
import { named } from "../../../lib/named";
import { Slot } from "../../../lib/ui-sdk";
import { cn } from "../../../lib/utils";
import { cva, type VariantProps } from "../../../lib/variants";

import { buttonInteraction, buttonLayout, buttonRecipe } from "./button.recipe";

const styledButtonVariants = /* @__PURE__ */ cva(
  [HIT_AREA, buttonLayout, FOCUS_RING, buttonInteraction],
  buttonRecipe,
);

type ClassValue = Parameters<typeof cn>[number];

type StyledButtonOptions = NonNullable<
  Parameters<typeof styledButtonVariants>[0]
>;

/** {@link buttonVariants} options: the styled variants plus `"unstyled"`. */
type ButtonVariantOptions = {
  class?: ClassValue;
  className?: ClassValue;
  size?: StyledButtonOptions["size"];
  variant?: "unstyled" | StyledButtonOptions["variant"];
};

/**
 * Button classes. `variant: "unstyled"` adds none of its own: the result is
 * the caller's `className` (or `class`), merged with `cn`, and `size` has no
 * effect.
 */
const buttonVariants = (options: ButtonVariantOptions = {}): string => {
  // cva accepted `null` at runtime, outside its type; keep accepting it.
  const { class: classValue, className, size, variant } = options ?? {};
  return variant === "unstyled"
    ? cn(classValue, className)
    : styledButtonVariants({
        // cva flattens the array, so the string matches passing each value.
        className: [classValue, className],
        size,
        variant,
      });
};

export type ButtonProps = {
  asChild?: boolean;
} & React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants>;

const Button = /* @__PURE__ */ named(
  "Button",
  ({
    asChild = false,
    className,
    ref: reference,
    size,
    variant,
    ...props
  }: ButtonProps & { ref?: React.Ref<HTMLButtonElement> }) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        // An unstyled button with no className renders no class attribute.
        className={
          cn(buttonVariants({ className, size, variant })) || undefined
        }
        ref={reference}
        {...props}
      />
    );
  },
);

export { Button, buttonVariants };
