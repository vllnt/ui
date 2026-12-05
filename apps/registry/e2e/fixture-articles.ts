import path from "node:path";
import { fileURLToPath } from "node:url";

/** The articles collection the E2E specs expect: two published articles and a draft. */
export const FIXTURE_ARTICLES_DIR = fileURLToPath(
  new URL("../test/fixtures/articles", import.meta.url),
);

const LOCAL_HOSTS = new Set(["127.0.0.1", "[::1]", "localhost"]);

/**
 * Whether the server under test reads {@link FIXTURE_ARTICLES_DIR}, so the
 * article specs can run.
 *
 * - No `PLAYWRIGHT_BASE_URL`: the dev server `playwright.config.ts` starts
 *   reads the fixtures.
 * - A local server (localhost): it must be built and started with
 *   `ARTICLES_DIR=test/fixtures/articles`, as CI does, and the test run must
 *   see the same `ARTICLES_DIR`. Anything else throws, so a dropped or mistyped
 *   variable fails the run instead of silently skipping the article specs.
 * - A deployed host has its own collection: false, and the specs skip.
 *
 * @returns true when the fixture articles are served, false for a deployed host
 * @throws when a local server is not set up to serve the fixture articles
 */
export function servesFixtureArticles(): boolean {
  const baseUrl = process.env.PLAYWRIGHT_BASE_URL;
  if (!baseUrl) return true;
  if (!LOCAL_HOSTS.has(new URL(baseUrl).hostname)) return false;

  const directory = process.env.ARTICLES_DIR ?? "";
  if (directory && path.resolve(directory) === FIXTURE_ARTICLES_DIR) return true;

  throw new Error(
    `The local server at ${baseUrl} must serve the fixture articles: build and start it, and run Playwright, with ARTICLES_DIR=test/fixtures/articles (got ${directory ? `"${directory}"` : "nothing"}).`,
  );
}
