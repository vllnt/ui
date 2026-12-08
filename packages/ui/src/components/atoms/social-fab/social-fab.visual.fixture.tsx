import { SocialFAB } from "./social-fab";

const noop = (): void => undefined;

const ACTIONS = [
  { id: "share", label: "Share", onClick: noop },
  { id: "copy", label: "Copy link", onClick: noop },
];

const SHARE_PLATFORMS = [
  {
    buildUrl: (pageUrl: string) => `https://share.example/?url=${pageUrl}`,
    key: "example",
    label: "Example Network",
  },
];

/** A SocialFAB with a focusable control on each side, so Tab has somewhere to go. */
export function SocialFabBetweenButtons() {
  return (
    <>
      <button type="button">Before the FAB</button>
      <SocialFAB
        actions={ACTIONS}
        labels={{ close: "Close", share: "Share" }}
        sharePlatforms={SHARE_PLATFORMS}
      />
      <button type="button">After the FAB</button>
    </>
  );
}
