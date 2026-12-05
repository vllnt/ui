import path from "node:path";
import { fileURLToPath } from "node:url";

/** The articles collection the E2E specs expect: two published articles and a draft. */
export const FIXTURE_ARTICLES_DIR = fileURLToPath(
  new URL("../test/fixtures/articles", import.meta.url),
);

/**
 * Whether the server under test reads {@link FIXTURE_ARTICLES_DIR}.
 *
 * True for the dev server `playwright.config.ts` starts, and for a local
 * production server (`PLAYWRIGHT_BASE_URL`) built and started with
 * `ARTICLES_DIR=test/fixtures/articles`, as CI does. A deployed instance has its
 * own collection, so it is false there.
 *
 * @returns true when the fixture articles are being served
 */
export function servesFixtureArticles(): boolean {
  if (!process.env.PLAYWRIGHT_BASE_URL) return true;

  return path.resolve(process.env.ARTICLES_DIR ?? "") === FIXTURE_ARTICLES_DIR;
}
