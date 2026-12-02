import { announce } from "@ui-sdk/core";

import type { ExternalToast } from "./toast-types";

type Priority = NonNullable<ExternalToast["priority"]>;

/** Takes the place of a cancelled toast's text. A screen reader skips a space. */
const BLANK = " ";

/** Milliseconds to wait for the blank: ui-sdk writes 100 ms after it announces. */
const BLANK_WRITTEN_AFTER = 150;

/** The live region ui-sdk keeps for `priority`, shared by everything it announces. */
function regionFor(priority: Priority): Element | null {
  return document.querySelector(
    `[data-ui-sdk-announcer][aria-live="${priority}"]`,
  );
}

/**
 * Takes a closed toast's text out of the announcer region of its priority.
 * ui-sdk empties the region when it announces, writes the text 100 ms later,
 * and never takes it out. A region with text has nothing waiting, so this
 * empties it. An empty region may still wait for the toast's text, so a blank
 * announcement takes the place of that write, and the blank goes once ui-sdk
 * has written it. Clearing a region announces nothing.
 */
function clearAnnouncements(priority: Priority): void {
  const region = regionFor(priority);
  if (region?.textContent) {
    region.textContent = "";
    return;
  }
  announce(BLANK, { priority });
  setTimeout(() => {
    const written = regionFor(priority);
    if (written?.textContent === BLANK) {
      written.textContent = "";
    }
  }, BLANK_WRITTEN_AFTER);
}

export { clearAnnouncements, type Priority };
