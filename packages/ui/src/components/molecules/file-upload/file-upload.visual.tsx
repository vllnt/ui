import { expectRendered, test } from "../../../../playwright/ct";

import { FileUploadWithFilePreview } from "./file-upload.visual.fixture";

test.describe("FileUpload Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<FileUploadWithFilePreview />);

    await expectRendered(page);
  });
});
