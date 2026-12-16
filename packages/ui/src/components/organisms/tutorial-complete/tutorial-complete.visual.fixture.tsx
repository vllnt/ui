import { TutorialComplete } from "./tutorial-complete";

// Playwright CT copies mount() props from node to the browser and turns a Set
// into a plain object. This fixture creates the props in the browser instead.
const noop = (): void => undefined;
const completedSections = new Set(["intro"]);
const sections = [{ id: "intro", title: "Introduction" }];
const labels = {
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
};

export function TutorialCompletePreview() {
  return (
    <TutorialComplete
      backHref="/tutorials"
      completedSections={completedSections}
      completionPercent={100}
      labels={labels}
      onGoToSection={noop}
      onRestart={noop}
      relatedContent={[]}
      sections={sections}
      shareUrl="https://example.com/tutorial"
      title="React Fundamentals"
    />
  );
}
