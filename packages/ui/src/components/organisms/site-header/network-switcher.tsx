"use client";

import {
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { flushSync } from "react-dom";

import { FOCUS_RING } from "../../../lib/focus-ring";
import { moveRovingFocus } from "../../../lib/roving-focus";
import type { ShellMaterial } from "../../../lib/shell-material";
import { AdapterLink } from "../../../lib/ui-adapter";
import { useBodyScrollLock } from "../../../lib/use-body-scroll-lock";
import { useEscapeKey } from "../../../lib/use-escape-key";
import { Link as UiLink } from "../../atoms/link/link";

import { useMinWidth, useOutsidePress } from "./menu-hooks";
import {
  NETWORK_PANEL_ID,
  NETWORK_TRIGGER,
  NetworkGroups,
  networkPanelClass,
  NetworkTitle,
  type RenderNetworkLabel,
  type SiteNetwork,
} from "./network-list";
import { hasPanelOptions, NetworkPanel } from "./network-panel";

type NetworkSwitcherProps = {
  /** The app's lockup: the title the trigger shows. */
  brand: ReactNode;
  /** Where the link of the current site goes: the root or the locale root. */
  homeHref: string;
  /** Names the link home of a page that runs no script: `labels.home`. */
  homeLabel: string;
  /** The material of the panel. */
  material: ShellMaterial;
  network: SiteNetwork;
  /** The path of the page. A new path closes the panel. */
  path: string;
  /** The header's `renderNetworkLabel`. */
  renderLabel?: RenderNetworkLabel;
};

/** The rows of the list, and no link a `header` or `footer` slot holds. */
const ROWS = 'a[data-shell-slot="switcher"]';

/**
 * The link home of a page that runs no script: it covers the title, so a press
 * on the title goes home, as it did when the title was the brand link.
 */
const NO_SCRIPT_HOME = `absolute inset-y-0 -left-2 right-0 rounded-md ${FOCUS_RING}`;

/** The open fill reads the state the button already announces. */
const OPEN_FILL =
  "aria-expanded:bg-accent aria-expanded:text-accent-foreground";

/** Arrow Up and Down, Home and End move between the rows, and wrap. */
function moveBetweenRows(event: KeyboardEvent<HTMLElement>): void {
  moveRovingFocus(event, ROWS, { orientation: "vertical" });
}

/**
 * The state of the disclosure, per page and per form. Esc closes it and hands
 * focus back to the button; a press outside closes it too. A new page closes
 * it, and so does a width that turns the panel into the full-screen sheet or
 * back (`sheet`): focus then goes to the button, not to the top of the page.
 */
/**
 * After a width change closed the open switcher (the panel became the sheet or
 * back), focus goes to the button when the switcher held it or the page lost
 * it. It remembers the form the switcher had while open.
 */
function useFocusOnFormChange({
  button,
  open,
  panel,
  sheet,
}: {
  button: RefObject<HTMLButtonElement | null>;
  open: boolean;
  panel: RefObject<HTMLDivElement | null>;
  sheet: boolean;
}): void {
  const openForm = useRef<boolean | undefined>(undefined);
  useEffect(() => {
    const before = openForm.current;
    openForm.current = open ? sheet : undefined;
    if (open || before === undefined || before === sheet) return;
    const active = document.activeElement;
    const lost =
      active === null ||
      active === document.body ||
      panel.current?.contains(active) === true;
    if (lost) button.current?.focus();
  }, [button, open, panel, sheet]);
}

function useDisclosure(path: string, sheet: boolean) {
  const buttonReference = useRef<HTMLButtonElement>(null);
  const panelReference = useRef<HTMLDivElement>(null);
  const [state, setState] = useState({ open: false, path, sheet });

  // Reset while rendering, not in an effect.
  const current = state.path === path && state.sheet === sheet;
  if (state.open && !current) setState({ open: false, path, sheet });
  const open = state.open && current;

  const close = useCallback(() => {
    setState({ open: false, path, sheet });
  }, [path, sheet]);
  // Esc, and the link home: the panel shuts and takes the focused link with
  // it, so focus goes back to the button instead of the top of the page.
  const closeToButton = useCallback(() => {
    close();
    buttonReference.current?.focus();
  }, [close]);
  useEscapeKey(closeToButton, { enabled: open });
  useFocusOnFormChange({
    button: buttonReference,
    open,
    panel: panelReference,
    sheet,
  });
  useOutsidePress({
    button: buttonReference,
    close,
    open,
    panel: panelReference,
  });

  // The panel stays `hidden` until React commits, and a hidden link takes no
  // focus: flush the update before the first link gets it. The full-screen
  // sheet gives focus to its Close button instead.
  const openAtFirstLink = (): void => {
    if (sheet) {
      setState({ open: true, path, sheet });
      return;
    }
    flushSync(() => {
      setState({ open: true, path, sheet });
    });
    panelReference.current?.querySelector<HTMLElement>(ROWS)?.focus();
  };
  const handleToggle = (): void => {
    setState({ open: !open, path, sheet });
  };
  // Focus leaving the title and the panel closes it. The open sheet may sit
  // in a portal, outside the wrapper's DOM, so the panel counts on its own.
  const handleBlur = (event: FocusEvent<HTMLElement>): void => {
    const next = event.relatedTarget;
    const inside =
      next instanceof Node &&
      (event.currentTarget.contains(next) ||
        panelReference.current?.contains(next) === true);
    if (next instanceof Node && !inside) close();
  };
  return {
    buttonReference,
    closeToButton,
    handleBlur,
    handleToggle,
    open,
    openAtFirstLink,
    panelReference,
  };
}

function Trigger({
  brand,
  label,
  onClick,
  open,
  reference,
}: {
  brand: ReactNode;
  label: string;
  onClick: () => void;
  open: boolean;
  reference: RefObject<HTMLButtonElement | null>;
}): React.ReactElement {
  return (
    <UiLink
      asChild
      className={`${NETWORK_TRIGGER} ${OPEN_FILL} ${FOCUS_RING}`}
      variant="muted"
    >
      <button
        aria-controls={NETWORK_PANEL_ID}
        aria-expanded={open}
        onClick={onClick}
        ref={reference}
        type="button"
      >
        <NetworkTitle
          brand={brand}
          chevronClassName={open ? "rotate-180" : ""}
          label={label}
        />
      </button>
    </UiLink>
  );
}

function NoScriptHome({
  href,
  label,
}: {
  href: string;
  label: string;
}): React.ReactElement {
  return (
    <noscript>
      <UiLink asChild className={NO_SCRIPT_HOME} variant="muted">
        <a aria-label={label} href={href} />
      </UiLink>
    </noscript>
  );
}

/**
 * The switcher's state on top of the disclosure: the form it takes at this
 * width, the scroll lock of the full-screen sheet, the search query, and the
 * keys of the button, the search field and the rows. `NetworkPanel` owns the
 * rest of the sheet's modal behaviour (focus containment, its layer), so the
 * 0.4.0 panel adds no listener.
 */
function useNetworkSwitcher(
  path: string,
  fullScreenBelow: SiteNetwork["fullScreenBelow"],
) {
  // The server and the first render say narrow; nothing opens before then.
  const wide = useMinWidth(fullScreenBelow ?? 0);
  const sheet = fullScreenBelow !== undefined && !wide;
  const disclosure = useDisclosure(path, sheet);
  const { buttonReference, open, openAtFirstLink, panelReference } = disclosure;
  const modal = open && sheet;
  useBodyScrollLock(modal);

  const searchReference = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  // Closing clears the search: reset while rendering, not in an effect.
  if (!open && query !== "") setQuery("");

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    const { altKey, ctrlKey, key, metaKey, target } = event;
    const arrowDown = key === "ArrowDown" && !altKey && !ctrlKey && !metaKey;
    if (target === buttonReference.current) {
      if (!arrowDown) return;
      event.preventDefault();
      openAtFirstLink();
    } else if (target === searchReference.current) {
      // Esc in a filled field clears it; the next Esc closes the switcher.
      if (key === "Escape" && query !== "") {
        event.preventDefault();
        event.stopPropagation();
        setQuery("");
        return;
      }
      const first = panelReference.current?.querySelector<HTMLElement>(ROWS);
      if (!arrowDown || !first) return;
      event.preventDefault();
      first.focus();
    } else {
      // The 0.4.0 panel's rows. `NetworkPanel` moves between its own rows
      // (the open sheet may sit in a portal), and the helper skips the key it
      // already took.
      moveBetweenRows(event);
    }
  };
  return {
    ...disclosure,
    handleKeyDown,
    modal,
    query,
    searchReference,
    setQuery,
  };
}

/** The 0.4.0 panel: a `nav` of the groups, for a network with no option. */
function NetworkNav({
  homeHref,
  material,
  network: { groups, label },
  onNavigate,
  open,
  panelReference,
  renderLabel,
}: {
  homeHref: string;
  material: ShellMaterial;
  network: SiteNetwork;
  onNavigate: () => void;
  open: boolean;
  panelReference: RefObject<HTMLDivElement | null>;
  renderLabel?: RenderNetworkLabel;
}): React.ReactElement {
  return (
    // No display utility on the panel: it would override `hidden`.
    <nav
      aria-label={label}
      className={networkPanelClass(material)}
      hidden={!open}
      id={NETWORK_PANEL_ID}
      ref={panelReference}
    >
      <div className="flex flex-col gap-1">
        <NetworkGroups
          groups={groups}
          homeHref={homeHref}
          HomeLink={AdapterLink}
          onNavigate={onNavigate}
          renderLabel={renderLabel}
        />
      </div>
    </nav>
  );
}

/**
 * The title of the bar, and the switcher behind it: one button that shows the
 * app's lockup and a chevron, and opens the list of sites. It takes the place
 * of the brand link, so a site that passes a `network` has no second button.
 * The groups render in the order you give. The row marked `current` keeps its
 * place and links home.
 *
 * The control follows the disclosure navigation pattern: the panel is a `nav`
 * of links, and the button carries `aria-expanded` and `aria-controls`. It sets
 * no `aria-haspopup`, which would announce a menu widget over a list of links.
 * The links sit in the page at every width, in a `hidden` panel while the panel
 * stays shut, so the server markup holds them for a crawler. The button needs
 * script to open the panel, so the server markup also holds a link home in a
 * `noscript`, over the title: a page that runs no script keeps its way home,
 * and one that does never sees it.
 *
 * Enter and Space toggle. Arrow Down on the button opens the panel and moves
 * focus to the first link. Inside, Arrow Up and Down, Home and End move between
 * the links. Esc closes and hands focus back to the button, and so does
 * following the link home; a press outside and focus leaving the title or the
 * panel (Tab, or a screen reader's swipe) close it too. Tab otherwise walks the
 * links in page order. The wrapper takes no role of its own: it gathers the
 * key and focus events of the button and the links under it.
 *
 * With `network.fullScreenBelow`, below that width the open switcher is a
 * full-screen modal sheet (see `NetworkPanel`): focus goes to its Close
 * button, stays inside, and the page under it does not scroll. With
 * `network.search`, Arrow Down in the field moves to the first row that
 * matches, and Esc in a filled field clears it (the next Esc closes). Tab order: Close (in the full-screen sheet), the `header` slot, the
 * search field, the rows, the `footer` slot.
 */
export function NetworkSwitcher({
  brand,
  homeHref,
  homeLabel,
  material,
  network,
  path,
  renderLabel,
}: NetworkSwitcherProps): React.ReactElement {
  const {
    buttonReference,
    closeToButton,
    handleBlur,
    handleKeyDown,
    handleToggle,
    modal,
    open,
    panelReference,
    query,
    searchReference,
    setQuery,
  } = useNetworkSwitcher(path, network.fullScreenBelow);
  const panel = {
    homeHref,
    material,
    network,
    open,
    panelReference,
    renderLabel,
  };

  return (
    <div
      className="relative"
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      role="presentation"
    >
      <Trigger
        brand={brand}
        label={network.label}
        onClick={handleToggle}
        open={open}
        reference={buttonReference}
      />
      <NoScriptHome href={homeHref} label={homeLabel} />
      {hasPanelOptions(network) ? (
        <NetworkPanel
          {...panel}
          modal={modal}
          onClose={closeToButton}
          onQueryChange={setQuery}
          onRowKeyDown={moveBetweenRows}
          query={query}
          searchReference={searchReference}
        />
      ) : (
        <NetworkNav {...panel} onNavigate={closeToButton} />
      )}
    </div>
  );
}
