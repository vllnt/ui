import { describe, expectTypeOf, it } from "vitest";

import type { closeAutoFocus } from "./ui-sdk";
import type { DialogPopup, useDialogPopup } from "./ui-sdk-dialog";

describe("useDialogPopup keeps the shape a copied panel was written against", () => {
  it("types closeFocus as the finalFocus that closeAutoFocus builds", () => {
    expectTypeOf<DialogPopup<{ open: boolean }>["closeFocus"]>().toEqualTypeOf<
      ReturnType<typeof closeAutoFocus>
    >();
  });

  it("hands the same closeFocus type from the hook", () => {
    expectTypeOf<
      ReturnType<typeof useDialogPopup>["closeFocus"]
    >().toEqualTypeOf<ReturnType<typeof closeAutoFocus>>();
  });
});
