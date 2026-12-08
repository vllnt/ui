import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "./carousel";

test.describe("Carousel Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <Carousel aria-label="Release stages" className="mx-12 w-64">
        <CarouselContent>
          <CarouselItem aria-label="1 of 3">Design</CarouselItem>
          <CarouselItem aria-label="2 of 3">Build</CarouselItem>
          <CarouselItem aria-label="3 of 3">Ship</CarouselItem>
        </CarouselContent>
        <CarouselPrevious />
        <CarouselNext />
      </Carousel>,
    );
    await expectRendered(page);

    await expect(page.getByRole("group", { name: "1 of 3" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Previous slide" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Next slide" })).toBeEnabled();
  });
});
