import { expect, test } from "@playwright/experimental-ct-react";

import { TutorialComplete } from "./tutorial-complete";

test.describe("TutorialComplete Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <TutorialComplete
        backHref="/tutorials"
        completedSections={new Set(["intro"])}
        completionPercent={100}
        labels={{
          backToTutorials: "Back to Tutorials",
          profileName: "Jane Doe",
          profileTagline: "React Developer",
          relatedContent: "Continue Learning",
          reviewSections: "Review Sections",
          shareOn: "Share on",
          shareTitle: "I just completed this tutorial!",
          startOver: "Start Over",
          tutorialComplete: "Tutorial Complete!",
          tutorialFinished: "Tutorial Finished",
          youveCompletedAll: "You've completed all sections of",
          youveFinishedWith: "You've finished with",
        }}
        onGoToSection={() => {}}
        onRestart={() => {}}
        relatedContent={[]}
        sections={[{ id: "intro", title: "Introduction" }]}
        shareUrl="https://example.com/tutorial"
        title="React Fundamentals"
      />,
    );
    await expect(page).toHaveScreenshot("tutorial-complete-default.png");
  });
});
