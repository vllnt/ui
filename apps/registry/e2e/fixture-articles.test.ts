import { afterEach, describe, expect, it, vi } from "vitest";

import { FIXTURE_ARTICLES_DIR, servesFixtureArticles } from "./fixture-articles";

describe("servesFixtureArticles", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is true for the dev server the Playwright config starts", () => {
    vi.stubEnv("PLAYWRIGHT_BASE_URL", "");
    vi.stubEnv("ARTICLES_DIR", "");

    expect(servesFixtureArticles()).toBe(true);
  });

  it("is true for a local server started with the fixture articles", () => {
    vi.stubEnv("PLAYWRIGHT_BASE_URL", "http://localhost:3100");
    vi.stubEnv("ARTICLES_DIR", FIXTURE_ARTICLES_DIR);

    expect(servesFixtureArticles()).toBe(true);
  });

  it("throws on CI for a local server without the fixture articles, instead of skipping", () => {
    vi.stubEnv("CI", "true");
    vi.stubEnv("PLAYWRIGHT_BASE_URL", "http://localhost:3100");
    vi.stubEnv("ARTICLES_DIR", "");

    expect(() => servesFixtureArticles()).toThrow(/ARTICLES_DIR/);
  });

  it("throws for a local server that reads another articles folder", () => {
    vi.stubEnv("PLAYWRIGHT_BASE_URL", "http://127.0.0.1:3100");
    vi.stubEnv("ARTICLES_DIR", "content/articles");

    expect(() => servesFixtureArticles()).toThrow(/ARTICLES_DIR/);
  });

  it("is false for a deployed host, which has its own collection", () => {
    vi.stubEnv("PLAYWRIGHT_BASE_URL", "https://ui.example.com");
    vi.stubEnv("ARTICLES_DIR", "");

    expect(servesFixtureArticles()).toBe(false);
  });
});
