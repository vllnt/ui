import { named } from "../../../lib/named";
import { cn } from "../../../lib/utils";

import { headingBase, headingSize } from "./heading.recipe";

/** Heading level 1–6. Drives both the semantic element and the scale step. */
export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

/** Props for {@link Heading}. */
export type HeadingProps = React.HTMLAttributes<HTMLHeadingElement> & {
  /** Semantic rank — renders `h1`–`h6`, plus its scale step unless `size` overrides it. */
  level?: HeadingLevel;
  ref?: React.Ref<HTMLHeadingElement>;
  /**
   * Visual scale step, decoupled from the semantic `level`. Defaults to `level`.
   * Use it to keep a correct document outline while matching a design — e.g.
   * `<Heading level={2} size={1}>` is an `h2` rendered at h1 size.
   */
  size?: HeadingLevel;
};

const headingTag = [undefined, "h1", "h2", "h3", "h4", "h5", "h6"] as const;

/**
 * Semantic heading that reads its font family, weight, and size from
 * theme-overridable design tokens (`--font-display`, `--font-weight-heading`,
 * `--font-size-h{n}`). `level` sets the element (`h1`–`h6`); `size` overrides
 * the visual scale step (defaults to `level`), so a brand restyles every heading
 * by overriding tokens — no fork.
 *
 * @example
 * <Heading level={1}>Page title</Heading>
 * @example
 * <Heading level={2} size={1}>An h2 sized like an h1</Heading>
 */
const Heading = /* @__PURE__ */ named(
  "Heading",
  ({ className, level = 2, ref, size, ...props }: HeadingProps) => {
    const Tag = headingTag[level];

    return (
      <Tag
        className={cn(headingBase, headingSize[size ?? level], className)}
        ref={ref}
        {...props}
      />
    );
  },
);

export { Heading };
