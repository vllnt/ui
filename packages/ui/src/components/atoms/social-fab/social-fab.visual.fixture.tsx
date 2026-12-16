import { useState } from "react";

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

/**
 * A SocialFAB with one action, a control after it for Tab to reach, and the
 * page's own record of what the FAB did. Playwright CT passes props as plain
 * data, so the callbacks live in the browser and print into the page.
 */
export function SocialFabRecordingEvents() {
  const [actionsRun, setActionsRun] = useState<string[]>([]);
  const [closes, setCloses] = useState<string[]>([]);

  const copyLink = () => {
    setActionsRun((previous) => [...previous, "copy"]);
  };
  const recordClose = (trigger: string) => {
    setCloses((previous) => [...previous, trigger]);
  };

  return (
    <>
      <SocialFAB
        actions={[{ id: "copy", label: "Copy link", onClick: copyLink }]}
        labels={{ close: "Close", share: "Share" }}
        onClose={recordClose}
      />
      <button type="button">After the FAB</button>
      <output aria-label="Actions run">{actionsRun.join(",")}</output>
      <output aria-label="Closes reported">{closes.join(",")}</output>
    </>
  );
}
