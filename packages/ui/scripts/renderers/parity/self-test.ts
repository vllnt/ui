import assert from "node:assert/strict";
import { cp, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import type { Browser } from "playwright";
import postcss from "postcss";

import { cases } from "./cases.ts";
import type { Consumer } from "./contract.ts";
import { sha256 } from "./react.ts";
import { captureShot, checkTabOrder, compareShots, createContext, environments, inspect, openFixture } from "./run.ts";
import { serve } from "./serve.ts";

const negatives = [
  { id: "story/WithDot", fault: "dot-aria", expected: /\[dot-aria\]/ },
  { id: "authored/status-fallback", fault: "surface", expected: /\[surface\]/ },
  { id: "edge/attributes-and-update", fault: "tab-order", expected: /\[tab-order\]/ },
] as const;

export async function selfTest(browser: Browser, reference: Consumer, dist: string, directory: string) {
  const environment = environments[0];
  assert.ok(environment);
  for (const { id, fault, expected } of negatives) {
    const fixture = cases.find((entry) => entry.id === id);
    assert.ok(fixture, id);
    const context = await createContext(browser, environment);
    try {
      const { page, checkErrors } = await openFixture(reference, environment, [fixture], context);
      await inspect(page);
      if (fault === "tab-order") await checkTabOrder(page);
      await page.evaluate(({ id, fault }) => window.rendererFixture.mutate(id, fault), { id, fault });
      const check = fault === "tab-order" ? checkTabOrder : inspect;
      await assert.rejects(() => check(page), expected);
      checkErrors();
      console.log(`Rejected ${fault} for ${id} at ${expected.source}`);
    } finally {
      await context.close();
    }
  }

  const fixture = cases.find(({ id }) => id === "story/WithDot");
  assert.ok(fixture);
  const modified = join(directory, "without-gap");
  await cp(dist, modified, { recursive: true });
  const stylesheet = join(modified, "styles.css");
  const css = postcss.parse(await readFile(stylesheet, "utf8"));
  let removed = 0;
  css.walkRules((rule) => {
    const selector = ".gap-1\\.5";
    if (!rule.selectors.includes(selector)) return;
    const selectors = rule.selectors.filter((entry) => entry !== selector);
    if (selectors.length) rule.selectors = selectors;
    else rule.remove();
    removed++;
  });
  assert.equal(removed, 1, "The negative CSS fixture must remove the real gap utility.");
  const alteredCss = css.toString();
  await writeFile(stylesheet, alteredCss);
  const server = await serve(modified);
  const baseline = await createContext(browser, environment);
  const mutation = await createContext(browser, environment);
  try {
    const first = await openFixture(reference, environment, [fixture], baseline);
    const second = await openFixture({ ...reference, url: server.url }, environment, [fixture], mutation);
    const original = await inspect(first.page);
    const altered = await inspect(second.page);
    assert.equal(original.aria, altered.aria);
    assert.notDeepEqual(original.roots[0]?.root.css, altered.roots[0]?.root.css);
    const a = await captureShot(first.page);
    const b = await captureShot(second.page);
    await assert.rejects(() => compareShots(first.page, a, b, directory, "missing-gap"), /\[pixels\]/);
    first.checkErrors();
    second.checkErrors();
    console.log(`Rejected missing gap-1.5 for ${fixture.id} at [pixels] (CSS SHA-256 ${sha256(Buffer.from(alteredCss))})`);
  } finally {
    await Promise.all([baseline.close(), mutation.close()]);
    await server.close();
  }
}
