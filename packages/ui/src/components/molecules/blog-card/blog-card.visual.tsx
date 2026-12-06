import { expect, test } from "@playwright/experimental-ct-react";

import { BlogCard } from "./blog-card";

test.describe("BlogCard Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <BlogCard
        href="#"
        post={{
          description: "A short description of the blog post content.",
          slug: "example-post",
          tags: ["example"],
          title: "Example Blog Post",
        }}
      />,
    );
    await expect(page).toHaveScreenshot("blog-card-default.png");
  });
});
