import * as React from "react";

import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./select";

/**
 * The `collisionPadding` the ui-sdk select content gets, one entry per render.
 * The real ui-sdk content still renders: the stand-in reads its props on the
 * way in and passes them on.
 */
const received = vi.hoisted((): { padding: unknown[] } => ({ padding: [] }));

vi.mock(import("@ui-sdk/react/select"), async (importOriginal) => {
  const actual = await importOriginal();
  const Recording = (
    props: React.ComponentProps<typeof actual.SelectContent>,
  ) => {
    received.padding.push(props.collisionPadding);
    return <actual.SelectContent {...props} />;
  };
  return { ...actual, SelectContent: Recording };
});

function latestPadding(props: React.ComponentProps<typeof SelectContent>) {
  received.padding.length = 0;
  render(
    <Select open>
      <SelectTrigger>
        <SelectValue placeholder="Pick" />
      </SelectTrigger>
      <SelectContent {...props}>
        <SelectItem value="a">Body</SelectItem>
      </SelectContent>
    </Select>,
  );
  return received.padding.at(-1);
}

describe("SelectContent collisionPadding", () => {
  it("reaches ui-sdk with position popper, as a number or the widest side", () => {
    expect(latestPadding({ collisionPadding: 20, position: "popper" })).toBe(
      20,
    );
    expect(
      latestPadding({
        collisionPadding: { bottom: 4, top: 12 },
        position: "popper",
      }),
    ).toBe(12);
  });

  it("does not reach ui-sdk with position item-aligned, which Radix ignores it in", () => {
    expect(
      latestPadding({ collisionPadding: 20, position: "item-aligned" }),
    ).toBe(0);
    expect(
      latestPadding({
        collisionPadding: { top: 12 },
        position: "item-aligned",
      }),
    ).toBe(0);
  });
});
