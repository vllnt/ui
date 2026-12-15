import { writeFile } from "node:fs/promises";

import type { Page } from "playwright";

export async function reviewShot(page: Page, selector: string, file: string) {
  const region = page.locator(selector);
  for (const quality of [80, 65, 50, 35, 20]) {
    const jpeg = await region.screenshot({ type: "jpeg", quality, animations: "disabled", caret: "hide" });
    if (jpeg.byteLength >= 60_000) continue;
    await writeFile(file, jpeg);
    return;
  }
  throw new Error(`Review JPEG exceeds 60 KB: ${file}`);
}
