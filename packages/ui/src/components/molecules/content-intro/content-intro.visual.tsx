import { expect, test } from "@playwright/experimental-ct-react";

import { ContentIntro } from "./content-intro";

test.describe("ContentIntro Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <ContentIntro
        completedSections={new Set<string>()}
        estimatedTime="10 min"
        onGoToSection={() => {}}
        onStart={() => {}}
        renderIntroContent={() => "Welcome to this tutorial."}
        sections={[
          { id: "intro", title: "Introduction" },
          { id: "basics", title: "Basics" },
        ]}
        title="Getting Started"
      />,
    );
    await expect(page).toHaveScreenshot("content-intro-default.png");
  });
});
