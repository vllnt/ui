"use client";

import {
  type ChangeEvent,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  useLayoutEffect,
} from "react";

import { portalTarget } from "@ui-sdk/core/renderer";
import Link from "next/link";
import { createPortal } from "react-dom";

import type { ShellMaterial } from "../../../lib/shell-material";
import { useFocusContainment } from "../../../lib/use-focus-containment";
import { Button } from "../../atoms/button/button";
import { Input } from "../../atoms/input/input";

import { MenuGlyph } from "./nav-parts";
import {
  filterNetworkGroups,
  NETWORK_PANEL_ID,
  NetworkGroups,
  networkPanelClass,
  type RenderNetworkLabel,
  type SiteNetwork,
} from "./network-list";

/** The id of the sheet's title, which names the dialog. */
const TITLE_ID = `${NETWORK_PANEL_ID}-title`;
const SEARCH_ID = `${NETWORK_PANEL_ID}-search`;

/**
 * Whether the network asks for more than the 0.4.0 panel: a full-screen form,
 * a search field or a slot. Without any of them the switcher keeps the 0.4.0
 * markup.
 */
export function hasPanelOptions(network: SiteNetwork): boolean {
  return (
    network.fullScreenBelow !== undefined ||
    network.search !== undefined ||
    network.header !== undefined ||
    network.footer !== undefined
  );
}

type NetworkPanelProps = {
  homeHref: string;
  material: ShellMaterial;
  /** The sheet is open and full screen, so the switcher is a modal dialog. */
  modal: boolean;
  network: SiteNetwork;
  /** Closes the switcher and hands focus back to the title. */
  onClose: () => void;
  onQueryChange: (query: string) => void;
  /** Moves focus between the rows on the arrow keys, Home and End. */
  onRowKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  open: boolean;
  panelReference: RefObject<HTMLDivElement | null>;
  query: string;
  renderLabel?: RenderNetworkLabel;
  searchReference: RefObject<HTMLInputElement | null>;
};

/**
 * The bar of the full-screen sheet: the network label as its title and the
 * Close button, over a hairline that sets it off from the rows scrolling under
 * it (the popover fill is the page colour in the dark theme). CSS shows it
 * below `fullScreenBelow`; above, it takes no space and no focus.
 */
function SheetBar({
  close,
  label,
  onClose,
}: {
  close: string;
  label: string;
  onClose: () => void;
}): React.ReactElement {
  return (
    <div
      className="items-center justify-between gap-2 border-b border-border bg-popover"
      data-network-sheet-bar
    >
      <p className="m-0 text-base font-semibold" id={TITLE_ID}>
        {label}
      </p>
      <Button
        aria-label={close}
        onClick={onClose}
        size="icon-lg"
        type="button"
        variant="ghost"
      >
        <MenuGlyph open />
      </Button>
    </div>
  );
}

function SearchField({
  label,
  onChange,
  reference,
  value,
}: {
  label: string;
  onChange: (query: string) => void;
  reference: RefObject<HTMLInputElement | null>;
  value: string;
}): React.ReactElement {
  return (
    <div>
      <label className="sr-only" htmlFor={SEARCH_ID}>
        {label}
      </label>
      <Input
        autoComplete="off"
        className="h-9 [@media(pointer:coarse)]:min-h-11"
        enterKeyHint="search"
        id={SEARCH_ID}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          onChange(event.target.value);
        }}
        placeholder={label}
        ref={reference}
        spellCheck={false}
        type="search"
        value={value}
      />
    </div>
  );
}

/**
 * The modal sheet's focus containment and layer, as `CommandDialog` picks it:
 * ui-sdk's `portalTarget` says `null` where the browser has a top layer, so the
 * sheet shows there as a manual popover, and otherwise names the element to
 * portal it into. Taking `popover` off on close hides it again.
 */
function useSheetLayer(
  panelReference: RefObject<HTMLDivElement | null>,
  modal: boolean,
): { portal: DocumentFragment | Element | null; topLayer: boolean } {
  useFocusContainment(panelReference, modal);
  const portal = modal ? portalTarget() : null;
  const topLayer = modal && portal === null;
  useLayoutEffect(() => {
    if (topLayer) panelReference.current?.showPopover();
  }, [panelReference, topLayer]);
  return { portal, topLayer };
}

/**
 * The switcher's list with the options of issue #873: a Close bar for the
 * full-screen sheet, the `header` slot, the search field, the groups, the live
 * region that says nothing matches, and the `footer` slot, in that order.
 *
 * The same element is the panel and the sheet: `data-fullscreen-below` lets
 * CSS turn it into the sheet below the width, so the server and the client
 * draw the same markup. The role, `aria-modal` and the name of the dialog
 * come while the sheet is open and never before, so the server, which never opens it,
 * renders none of them.
 *
 * The open sheet leaves the header's layer the way a `CommandDialog` does,
 * through ui-sdk's `portalTarget`: it goes to the browser's top layer, in
 * place, or, where the browser has none, into a portal at the end of the body.
 * Page layers above the header, and a transformed, filtered or backdrop-blurred
 * ancestor, no longer cover or clip it. It keeps focus inside while open and
 * hands it back on close.
 */
export function NetworkPanel(props: NetworkPanelProps): ReactNode {
  const { portal, topLayer } = useSheetLayer(props.panelReference, props.modal);
  const panel = <PanelElement {...props} topLayer={topLayer} />;
  return portal ? createPortal(panel, portal) : panel;
}

/** The panel itself; `topLayer` makes it a manual popover. */
function PanelElement({
  homeHref,
  material,
  modal,
  network,
  onClose,
  onQueryChange,
  onRowKeyDown,
  open,
  panelReference,
  query,
  renderLabel,
  searchReference,
  topLayer,
}: NetworkPanelProps & { topLayer: boolean }): React.ReactElement {
  const { footer, fullScreenBelow, header, label, labels, search } = network;
  const groups = search
    ? filterNetworkGroups(network.groups, query)
    : network.groups;
  return (
    // No display utility on the panel: it would override `hidden`.
    <div
      aria-labelledby={modal ? TITLE_ID : undefined}
      aria-modal={modal ? true : undefined}
      className={networkPanelClass(material)}
      data-fullscreen-below={fullScreenBelow}
      data-slot="network-switcher"
      hidden={!open}
      id={NETWORK_PANEL_ID}
      popover={topLayer ? "manual" : undefined}
      ref={panelReference}
      role={modal ? "dialog" : undefined}
    >
      <div
        className="flex flex-col gap-2"
        onKeyDown={onRowKeyDown}
        role="presentation"
      >
        {fullScreenBelow !== undefined && labels ? (
          <SheetBar close={labels.close} label={label} onClose={onClose} />
        ) : null}
        {header}
        {search ? (
          <SearchField
            label={search.label}
            onChange={onQueryChange}
            reference={searchReference}
            value={query}
          />
        ) : null}
        <nav aria-label={label}>
          <div className="flex flex-col gap-1">
            <NetworkGroups
              groups={groups}
              homeHref={homeHref}
              HomeLink={Link}
              onNavigate={onClose}
              renderLabel={renderLabel}
            />
          </div>
        </nav>
        {search ? (
          <EmptyStatus groups={groups} query={query} search={search} />
        ) : null}
        {footer}
      </div>
    </div>
  );
}

/**
 * A polite live region, in the page from the first render so assistive tech
 * reads the message when a query first matches nothing.
 */
function EmptyStatus({
  groups,
  query,
  search,
}: {
  groups: readonly unknown[];
  query: string;
  search: NonNullable<SiteNetwork["search"]>;
}): ReactNode {
  return (
    <p className="m-0 px-2 text-sm text-muted-foreground" role="status">
      {groups.length === 0 ? search.empty(query.trim()) : null}
    </p>
  );
}
