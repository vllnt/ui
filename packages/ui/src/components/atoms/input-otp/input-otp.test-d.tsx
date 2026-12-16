import type * as React from "react";
import { describe, expectTypeOf, it } from "vitest";

import type { InputOTP } from "./input-otp";

type InputOTPProps = React.ComponentProps<typeof InputOTP>;

describe("InputOTP defaultValue", () => {
  it("is a string, because input-otp reads nothing else", () => {
    expectTypeOf<InputOTPProps["defaultValue"]>().toEqualTypeOf<
      string | undefined
    >();
  });
});

describe("InputOTP formAction", () => {
  it("takes a URL string", () => {
    expectTypeOf<{ formAction: string }>().toExtend<InputOTPProps>();
  });

  it("does not take a function, which cannot be put on the input after the render", () => {
    expectTypeOf<{
      formAction: (formData: FormData) => void;
    }>().not.toExtend<InputOTPProps>();
  });
});
