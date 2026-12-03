import type * as React from "react";

import { Slot } from "../../../lib/ui-sdk";

type AspectRatioProps = React.ComponentProps<"div"> & {
  /**
   * Renders the single child element as the content box, with the box's props
   * merged in, instead of a `div`.
   */
  asChild?: boolean;
  /** Width divided by height, for example `16 / 9`. Defaults to `1`. */
  ratio?: number;
};

/**
 * Keeps its content at a fixed width-to-height ratio. The outer box takes the
 * full width and reserves the height; the content fills it.
 *
 * @param props - `ratio`, `asChild` and any `div` props, which go to the content box.
 * @returns The sized wrapper with the content box inside.
 * @example
 * <AspectRatio ratio={16 / 9}><img alt="" className="size-full object-cover" src="/a.jpg" /></AspectRatio>
 */
function AspectRatio({
  asChild,
  ratio = 1,
  style,
  ...props
}: AspectRatioProps): React.ReactElement {
  const contentStyle: React.CSSProperties = {
    ...style,
    inset: 0,
    position: "absolute",
  };

  return (
    <div
      data-aspect-ratio-wrapper=""
      style={{
        paddingBottom: `${100 / ratio}%`,
        position: "relative",
        width: "100%",
      }}
    >
      {asChild ? (
        <Slot {...props} style={contentStyle} />
      ) : (
        <div {...props} style={contentStyle} />
      )}
    </div>
  );
}

export type { AspectRatioProps };
export { AspectRatio };
