import { TableOfContentsPanel } from "./table-of-contents-panel";

// Playwright CT copies mount() props from node to the browser and turns a Set
// into a plain object. This fixture creates the props in the browser instead.
const noop = (): void => undefined;
const completedSections = new Set<string>();
const sections = [
  { id: "intro", title: "Introduction" },
  { id: "basics", title: "Basics" },
];

export function TableOfContentsPanelPreview() {
  return (
    <TableOfContentsPanel
      completedSections={completedSections}
      completionCount={0}
      currentSectionIndex={0}
      onSelectSection={noop}
      sections={sections}
      totalSections={2}
    />
  );
}
