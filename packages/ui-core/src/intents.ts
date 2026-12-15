/**
 * The four actions an input can ask a component to run. `./spatial` and
 * `./scene` both read this list and neither imports the other, so a bundler
 * that does not tree-shake loads these lines and nothing more.
 */
export const inputIntents = [
  "activate",
  "dismiss",
  "next",
  "previous",
] as const;
export type InputIntentName = (typeof inputIntents)[number];
