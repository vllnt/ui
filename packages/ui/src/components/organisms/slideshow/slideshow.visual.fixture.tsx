import { Slideshow } from "./slideshow";

// Playwright CT copies mount() props from node to the browser and turns a Set
// into a plain object. This fixture creates the props in the browser instead.
const noop = (): void => undefined;
const completedSections = new Set<string>();
const sections = [
  { id: "intro", title: "Introduction" },
  { id: "setup", title: "Setup" },
];

export function SlideshowPreview() {
  return (
    <Slideshow
      completedSections={completedSections}
      currentIndex={0}
      onComplete={noop}
      onExit={noop}
      onNavigate={noop}
      onToggleSection={noop}
      renderContent={() => "Slide content here."}
      sections={sections}
      title="Tutorial Slideshow"
    />
  );
}
