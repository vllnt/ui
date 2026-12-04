import { LauncherDock, type LauncherDockPlacement } from "./launcher-dock";

const PARAGRAPHS = Array.from(
  { length: 30 },
  (_, index) => `Paragraph ${index + 1}`,
);

const noop = (): void => undefined;

/**
 * A long page with a text field and the dock at its end. Playwright CT passes
 * props as plain data, so the page and its callback live in the browser here.
 */
export function LauncherDockPage(props: {
  hideOnScroll?: boolean;
  placement?: LauncherDockPlacement;
}): React.ReactElement {
  return (
    <main className="p-4">
      <input aria-label="Name" className="border" />
      {PARAGRAPHS.map((text) => (
        <p className="h-16" key={text}>
          {text}
        </p>
      ))}
      <p data-testid="last">The end</p>
      <LauncherDock
        hideOnScroll={props.hideOnScroll}
        label="Search…"
        onOpen={noop}
        placement={props.placement}
        shortcut="mod+k"
      />
    </main>
  );
}
