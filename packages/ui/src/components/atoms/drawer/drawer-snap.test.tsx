import * as React from "react";

import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "./drawer";

/**
 * The physics the ui-sdk drawer gets, one entry per render. The real ui-sdk
 * drawer still renders: the stand-in reads its props on the way in and passes
 * them on.
 */
const received = vi.hoisted((): { physics: unknown[] } => ({ physics: [] }));

vi.mock(import("@ui-sdk/react/drawer"), async (importOriginal) => {
  const actual = await importOriginal();
  const Recording = (props: React.ComponentProps<typeof actual.Drawer>) => {
    received.physics.push(props.physics);
    return <actual.Drawer {...props} />;
  };
  return { ...actual, Drawer: Recording };
});

function latestPhysics(props: React.ComponentProps<typeof Drawer>): unknown {
  received.physics.length = 0;
  render(
    <Drawer defaultOpen {...props}>
      <DrawerContent>
        <DrawerTitle>Title</DrawerTitle>
        <DrawerDescription>Body</DrawerDescription>
      </DrawerContent>
    </Drawer>,
  );
  return received.physics.at(-1);
}

describe("Drawer snapToSequentialPoint", () => {
  it("stops a fast swipe at the next snap point when it is true", () => {
    expect(latestPhysics({ snapToSequentialPoint: true })).toEqual({
      skipSnapPoints: false,
    });
  });

  it("lets a fast swipe pass over snap points when it is false", () => {
    expect(latestPhysics({ snapToSequentialPoint: false })).toEqual({
      skipSnapPoints: true,
    });
  });

  it("leaves the physics to ui-sdk when it is not set", () => {
    expect(latestPhysics({})).toBeUndefined();
  });

  it("lets an explicit skipSnapPoints in physics win", () => {
    expect(
      latestPhysics({
        physics: { skipSnapPoints: true },
        snapToSequentialPoint: true,
      }),
    ).toEqual({ skipSnapPoints: true });
  });
});
