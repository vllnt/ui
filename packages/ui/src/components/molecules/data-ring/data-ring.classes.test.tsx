import { composeStories } from "@storybook/react-vite";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { classOutput } from "../../../lib/__tests__/class-output";

import { DataRing, DataRingSeries } from "./data-ring";
import * as stories from "./data-ring.stories";

const VARIANTS: readonly [string, React.ReactElement][] = [
  [
    "every tone but warning",
    <DataRing centerLabel="4" key="a" label="Tones">
      <DataRingSeries label="Danger" tone="danger" value={90} />
      <DataRingSeries label="Neutral" tone="neutral" value={60} />
      <DataRingSeries label="Success" tone="success" value={30} />
      <DataRingSeries label="Warn" tone="warn" value={45} />
    </DataRing>,
  ],
  [
    "warning, no tone and a threshold",
    <DataRing key="b" label="Mixed">
      <DataRingSeries
        label="Warning"
        threshold={80}
        tone="warning"
        value={70}
      />
      <DataRingSeries label="No tone" threshold={50} value={40} />
    </DataRing>,
  ],
  [
    "series without a value",
    <DataRing centerLabel="–" key="c" label="Waiting">
      <DataRingSeries label="Ready" unit="%" value={62} />
      <DataRingSeries label="Waiting" />
      <DataRingSeries label="Not a number" value={Number.NaN} />
    </DataRing>,
  ],
  [
    "a caller className and a hidden legend",
    <DataRing className="mt-4 w-fit" key="d" label="Custom" legend="hidden">
      <DataRingSeries label="Only" tone="success" unit="%" value={20} />
    </DataRing>,
  ],
  [
    "a custom size and stroke",
    <DataRing key="e" label="Sized" size={120} stroke={6}>
      <DataRingSeries label="Outer" value={50} />
      <DataRingSeries label="Inner" value={25} />
    </DataRing>,
  ],
];

/**
 * The snapshots hold the class output recorded on main, while ThresholdRing
 * still joined its classes with `cn`. Moving it to `cx` must not change a
 * single class for any story or variant of DataRing, which renders it.
 */
describe("DataRing class output", () => {
  it.each(Object.entries(composeStories(stories)))(
    "story %s",
    (_name, Story) => {
      const { container } = render(<Story />);
      expect(classOutput(container)).toMatchSnapshot();
    },
  );

  it.each(VARIANTS)("variant: %s", (_name, element) => {
    const { container } = render(element);
    expect(classOutput(container)).toMatchSnapshot();
  });
});
