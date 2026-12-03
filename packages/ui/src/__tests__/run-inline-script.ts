import { runInNewContext } from "node:vm";

/**
 * Runs the source of an inline script against the test's `document` and
 * `localStorage`, the way a browser runs it before the first paint. The script
 * gets a context of its own, so a global it leaks shows on the returned object.
 *
 * @param source - The script text.
 * @param globals - What the script sees as globals; the test's `document` and
 *   `localStorage` when left out.
 * @returns the context the script ran in.
 */
export function runInlineScript(
  source: string,
  globals?: Record<string, unknown>,
): Record<string, unknown> {
  const context = globals ?? { document, localStorage };
  runInNewContext(source, context);
  return context;
}
