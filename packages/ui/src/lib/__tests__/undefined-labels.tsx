import { cleanup, render } from "@testing-library/react";
import type { ReactElement } from "react";
import { expect } from "vitest";

const REACT_ID = /«[^»]*»|:r[\da-z]+:|_r_[\da-z]+_/g;

function markup(element: ReactElement): string {
  render(element);
  const html = document.body.innerHTML.replaceAll(REACT_ID, "id");
  cleanup();
  return html;
}

/**
 * Renders `build` once without labels and once with every label key set to
 * `undefined`, and expects the same markup: a label left `undefined` keeps its
 * default text and accessible name (#1055).
 */
export function expectUndefinedLabelsKeepDefaults<TLabels extends object>(
  build: (labels?: TLabels) => ReactElement,
  undefinedLabels: TLabels,
): void {
  const withDefaults = markup(build());
  expect(markup(build(undefinedLabels))).toBe(withDefaults);
}
