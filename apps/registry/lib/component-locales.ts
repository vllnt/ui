/**
 * The locales every component page ships in
 * (`content/components/<slug>/<locale>.mdx`).
 *
 * The library gate `components:verify-mdx` owns this list; the site's
 * `i18n/locales.ts` re-uses it, so the gate never imports site code.
 */
export const locales = ["en", "fr"] as const;

export type Locale = (typeof locales)[number];
