import type { ReactNode } from "react";

/** A native button: `onPress` and `title` only. */
export function Button({
  title,
}: {
  onPress?: () => void;
  title: string;
}): ReactNode {
  return <span>{title}</span>;
}
