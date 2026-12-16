import type * as React from "react";
import { describe, expectTypeOf, it } from "vitest";

import type { Carousel } from "./carousel";
import type { CarouselApi, CarouselPlugin } from "./carousel-api";
import type { CarouselOptions } from "./carousel-options";

type CarouselProps = React.ComponentProps<typeof Carousel>;

describe("Carousel opts", () => {
  it("takes the Embla options a consumer wrote for 0.3.0", () => {
    expectTypeOf<{
      containScroll: "trimSnaps";
      dragFree: true;
      slidesToScroll: 2;
    }>().toExtend<CarouselOptions>();
    expectTypeOf<{
      breakpoints: { "(min-width: 768px)": { loop: true } };
      inViewThreshold: [0, 0.5];
      watchResize: false;
    }>().toExtend<CarouselOptions>();
  });

  it("is what the Carousel takes as opts", () => {
    expectTypeOf<CarouselProps["opts"]>().toEqualTypeOf<
      CarouselOptions | undefined
    >();
  });

  it("does not take a function where ui-sdk cannot run one", () => {
    expectTypeOf<{
      watchDrag: () => boolean;
    }>().not.toExtend<CarouselOptions>();
  });
});

describe("Carousel plugins and setApi", () => {
  it("plugins takes a list of CarouselPlugin", () => {
    expectTypeOf<CarouselProps["plugins"]>().toEqualTypeOf<
      CarouselPlugin[] | undefined
    >();
  });

  it("setApi hands over a CarouselApi", () => {
    expectTypeOf<NonNullable<CarouselProps["setApi"]>>()
      .parameter(0)
      .toEqualTypeOf<CarouselApi>();
  });
});

describe("CarouselApi", () => {
  it("scrolls with a jump flag", () => {
    expectTypeOf<CarouselApi["scrollTo"]>().parameters.toEqualTypeOf<
      [index: number, jump?: boolean]
    >();
    expectTypeOf<CarouselApi["scrollNext"]>().parameters.toEqualTypeOf<
      [jump?: boolean]
    >();
  });

  it("has the members a 0.3.0 consumer calls", () => {
    expectTypeOf<CarouselApi["reInit"]>().toBeFunction();
    expectTypeOf<CarouselApi["slidesInView"]>().returns.toEqualTypeOf<
      number[]
    >();
    expectTypeOf<
      CarouselApi["scrollProgress"]
    >().returns.toEqualTypeOf<number>();
    expectTypeOf<
      CarouselApi["rootNode"]
    >().returns.toEqualTypeOf<HTMLElement>();
  });

  it("listens to every Embla event", () => {
    expectTypeOf<Parameters<CarouselApi["on"]>[0]>().toEqualTypeOf<
      | "destroy"
      | "init"
      | "pointerDown"
      | "pointerUp"
      | "reInit"
      | "resize"
      | "scroll"
      | "select"
      | "settle"
      | "slideFocus"
      | "slideFocusStart"
      | "slidesChanged"
      | "slidesInView"
    >();
  });
});
