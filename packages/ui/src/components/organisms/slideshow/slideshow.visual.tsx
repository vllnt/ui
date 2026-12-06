import { expect, test } from "@playwright/experimental-ct-react";

import { Slideshow } from "./slideshow";

test.describe("Slideshow Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <Slideshow
        completedSections={new Set<string>()}
        currentIndex={0}
        onComplete={() => {}}
        onExit={() => {}}
        onNavigate={() => {}}
        onToggleSection={() => {}}
        renderContent={() => "Slide content here."}
        sections={[
          { id: "intro", title: "Introduction" },
          { id: "setup", title: "Setup" },
        ]}
        title="Tutorial Slideshow"
      />,
    );
    await expect(page).toHaveScreenshot("slideshow-default.png");
  });
});
