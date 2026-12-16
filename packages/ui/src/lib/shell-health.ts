import { createElement, type ReactElement } from "react";

import { MUTED_TEXT } from "./shell-link";
import { statusDotVariants, type StatusTone } from "./status-dot";

/**
 * The live state of a site that a shell link points to, e.g.
 * `{ label: "Degraded", tone: "warning" }`. `label` is a display string in the
 * page's language and carries the meaning; `tone` colours the dot beside it
 * and adds no meaning. The library has no health words of its own.
 */
export type ShellHealth = {
  label: string;
  tone: StatusTone;
};

/**
 * An id the shell can put on a node and name in `aria-describedby`: the parts
 * joined by `-`, with every run of characters other than letters, digits, `_`
 * and `-` replaced by one `-`. It needs no hook, so a server-rendered shell
 * builds the same id.
 */
export function shellHintId(...parts: readonly (number | string)[]): string {
  return parts.join("-").replaceAll(/[^\w-]+/g, "-");
}

/**
 * The health of a link: a dot in the tone, then the label, in small muted
 * text. It sits inside the anchor, so the link keeps one hit area. Being
 * `aria-hidden`, it stays out of the link's name, which remains the label. Its
 * `id` lets the anchor read it as its description through `aria-describedby`.
 * Nothing without a health, or with a blank label (empty or whitespace).
 */
export function shellHealthHint(
  health: ShellHealth | undefined,
  id: string,
): ReactElement | undefined {
  return health?.label.trim()
    ? createElement(
        "span",
        {
          "aria-hidden": true,
          className: `inline-flex items-center gap-1 ${MUTED_TEXT}`,
          "data-slot": "shell-health",
          id,
        },
        createElement("span", {
          "aria-hidden": true,
          className: statusDotVariants({ tone: health.tone }),
        }),
        health.label,
      )
    : undefined;
}
