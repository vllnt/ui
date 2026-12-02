/** The live regions ui-sdk keeps on the page to announce toasts and more. */
const ANNOUNCER_SELECTOR = "[data-ui-sdk-announcer]";

/**
 * Empties the announcer regions. ui-sdk writes a toast's text into one when the
 * toast shows, so a screen reader speaks it once, and never takes it out. The
 * text then stays on the page after the toast closes, where a text or role
 * query finds a toast nobody sees. Clearing a region announces nothing.
 */
function clearAnnouncements(): void {
  document.querySelectorAll(ANNOUNCER_SELECTOR).forEach((region) => {
    region.textContent = "";
  });
}

export { clearAnnouncements };
