import { useState } from "react";

import {
  CommandDialog,
  CommandInput,
  CommandItem,
  CommandList,
} from "../../molecules/command/command";

import { SiteHeader } from "./site-header";

const LABELS = {
  close: "Close menu",
  home: "Acme home",
  menu: "Menu",
  open: "Open menu",
  primary: "Primary",
};

const SITES = Array.from({ length: 24 }, (_, index) => ({
  current: false,
  href: `https://site-${index + 1}.example.com`,
  label: `Site ${index + 1}`,
}));

const NETWORK = {
  fullScreenBelow: 768 as const,
  groups: [
    {
      id: "current",
      items: [
        { current: true, href: "https://docs.example.com", label: "Docs" },
      ],
    },
    {
      heading: "Products",
      id: "products",
      items: [
        { current: false, href: "https://cafe.example.com", label: "Café" },
        ...SITES,
      ],
    },
  ],
  header: <p>Every Acme site</p>,
  label: "Acme network",
  labels: { close: "Close sites" },
  search: {
    empty: (query: string) => `No site matches “${query}”`,
    label: "Search sites",
  },
};

/**
 * A header whose switcher has every option, over a page tall enough to scroll.
 * Its `footer` opens a `CommandDialog`, as the docs example does. Playwright
 * CT passes props as plain data, so the callbacks and the slots live in the
 * browser here. `headerWrapperClassName` puts the header in a wrapper with those
 * classes, e.g. `backdrop-blur`, to show what an ancestor does to the sheet.
 */
export function NetworkSwitcherPreview({
  headerWrapperClassName,
}: {
  headerWrapperClassName?: string;
}): React.ReactElement {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const footer = (
    <button
      className="min-h-11 w-full text-left"
      onClick={() => {
        setPaletteOpen(true);
      }}
      type="button"
    >
      Search everything
    </button>
  );
  return (
    <div>
      <div className={headerWrapperClassName} data-testid="header-wrapper">
        <SiteHeader
          brand="Acme"
          homeHref="/"
          items={[]}
          labels={LABELS}
          network={{ ...NETWORK, footer }}
        />
      </div>
      <CommandDialog
        fullScreenBelow={768}
        onOpenChange={setPaletteOpen}
        open={paletteOpen}
      >
        <CommandInput placeholder="Search everything" />
        <CommandList>
          <CommandItem>Getting started</CommandItem>
        </CommandList>
      </CommandDialog>
      <main style={{ height: 3000 }}>Page</main>
    </div>
  );
}
