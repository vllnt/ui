import type { ComponentPropsWithoutRef, ReactNode } from "react";

/** A web button: native `<button>` props, no `onPress`. */
export function Button(props: ComponentPropsWithoutRef<"button">): ReactNode {
  return <button type="button" {...props} />;
}

/** A badge with one own prop. */
export function Badge({
  tone = "neutral",
}: {
  tone?: "danger" | "neutral";
}): ReactNode {
  return <span data-tone={tone} />;
}
