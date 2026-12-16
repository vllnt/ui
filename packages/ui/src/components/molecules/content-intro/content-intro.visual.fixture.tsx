import { ContentIntro } from "./content-intro";

// Playwright CT copies mount() props from node to the browser and turns a Set
// into a plain object. This fixture creates the props in the browser instead.
const noop = (): void => undefined;
const completedSections = new Set<string>();
const sections = [
  { id: "intro", title: "Introduction" },
  { id: "basics", title: "Basics" },
];

export function ContentIntroPreview() {
  return (
    <ContentIntro
      completedSections={completedSections}
      estimatedTime="10 min"
      onGoToSection={noop}
      onStart={noop}
      renderIntroContent={() => "Welcome to this tutorial."}
      sections={sections}
      title="Getting Started"
    />
  );
}
