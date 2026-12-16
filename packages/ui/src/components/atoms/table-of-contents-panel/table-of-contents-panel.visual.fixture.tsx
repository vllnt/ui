import { TableOfContentsPanel } from "./table-of-contents-panel";

/**
 * Playwright CT copies mount() props from node to the browser and turns a Set
 * into a plain object. This fixture creates the props in the browser instead.
 * The panel opens with the first section done and the second one current.
 */
const noop = (): void => undefined;
const completedSections = new Set<string>(["intro"]);
const sections = [
  { id: "intro", title: "Introduction" },
  { id: "basics", title: "Basics" },
];

export function TableOfContentsPanelPreview() {
  return (
    <TableOfContentsPanel
      completedSections={completedSections}
      completionCount={1}
      currentSectionIndex={1}
      onReset={noop}
      onSelectSection={noop}
      open
      sections={sections}
      totalSections={2}
    />
  );
}
