import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } from "./input-otp";

test.describe("InputOTP Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <InputOTP aria-label="One-time code" maxLength={6}>
        <InputOTPGroup>
          <InputOTPSlot index={0} />
          <InputOTPSlot index={1} />
          <InputOTPSlot index={2} />
        </InputOTPGroup>
        <InputOTPSeparator />
        <InputOTPGroup>
          <InputOTPSlot index={3} />
          <InputOTPSlot index={4} />
          <InputOTPSlot index={5} />
        </InputOTPGroup>
      </InputOTP>,
    );
    await expectRendered(page);

    const code = page.getByRole("textbox", { name: "One-time code" });
    await code.pressSequentially("381604");
    await expect(code).toHaveValue("381604");
  });
});
