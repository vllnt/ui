import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";

import type { Browser, Page } from "playwright";
import postcss from "postcss";

import { cases } from "./cases.ts";
import type { Consumer } from "./contract.ts";
import { parityVerdict, type EnvironmentResult } from "./evidence.ts";
import { sha256 } from "./react.ts";
import {
  captureShot, checkDelegatedClick, checkTabOrder, compareShots, createContext,
  environments, inspect, openFixture, runParity,
} from "./run.ts";
import { serve } from "./serve.ts";
import { archiveRevision, gitIn, verifyRevision } from "./snapshot.ts";

const negatives = [
  { id: "story/WithDot", fault: "dot-aria", expected: /\[dot-aria\]/ },
  { id: "authored/status-fallback", fault: "surface", expected: /\[surface\]/ },
  { id: "edge/attributes-and-update", fault: "tab-order", expected: /\[tab-order\]/ },
] as const;

async function withoutUtility(dist: string, directory: string, name: string) {
  const modified = join(directory, "without-" + name);
  await cp(dist, modified, { recursive: true });
  const stylesheet = join(modified, "styles.css");
  const css = postcss.parse(await readFile(stylesheet, "utf8"));
  const selector = "." + name.replaceAll(".", "\\.");
  let removed = 0;
  css.walkRules((rule) => {
    if (!rule.selectors.includes(selector)) return;
    const selectors = rule.selectors.filter((entry) => entry !== selector);
    if (selectors.length) rule.selectors = selectors;
    else rule.remove();
    removed++;
  });
  assert.equal(removed, 1, `The negative CSS fixture must remove the real ${name} utility.`);
  const alteredCss = css.toString();
  await writeFile(stylesheet, alteredCss);
  return { server: await serve(modified), alteredCss };
}

function addDotContent(page: Page, kind: "comment" | "text") {
  return page.evaluate((kind) => {
    const dot = document.querySelector("[data-badge-dot]");
    if (!dot) throw new Error("Missing fixture dot.");
    dot.append(kind === "comment"
      ? document.createComment("framework marker")
      : document.createTextNode("unexpected content"));
  }, kind);
}

// Wrap the real React fixture in an inert host that dispatches a synthetic event.
const redispatchingAdapter = (replaceOriginal: boolean) => `
const original = window.rendererAdapter;
window.rendererAdapter = {
  ...original,
  async mount(container, props) {
    const host = document.createElement("parity-redispatch-host");
    host.style.display = "contents";
    container.append(host);
    const root = await original.mount(host, props);
    root.addEventListener("click", (event) => {
      if (${replaceOriginal}) event.stopPropagation();
      host.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    return root;
  },
};
`;

const delayedRedispatchingAdapter = `
const original = window.rendererAdapter;
const hosts = new WeakMap();
window.rendererAdapter = {
  async mount(container, props) {
    const host = document.createElement("parity-redispatch-host");
    host.style.display = "contents";
    container.append(host);
    const state = { host, clicked: false };
    hosts.set(container, state);
    const root = await original.mount(host, props);
    root.addEventListener("click", () => { state.clicked = true; });
    return root;
  },
  async update(container, props) {
    const { host, clicked } = hosts.get(container);
    const root = await original.update(host, props);
    if (clicked) setTimeout(() => host.dispatchEvent(new MouseEvent("click", { bubbles: true })), 100);
    return root;
  },
  async unmount(container) {
    const { host } = hosts.get(container);
    await original.unmount(host);
    host.remove();
  },
};
`;

export async function testEvidence(directory: string) {
  await test("manifest rejects incomplete, duplicate, skipped or extra environments and cases", () => {
    const ids = cases.map(({ id }) => id);
    const rows: EnvironmentResult[] = environments.map((environment) => ({
      ...environment, status: "passed", caseCount: ids.length, caseIds: ids, differingPixels: 0,
    }));
    const [first, duplicate, ...others] = rows;
    const [firstId] = ids;
    assert.ok(first && duplicate && firstId);
    const rest = [duplicate, ...others];
    assert.equal(parityVerdict(rows.toReversed()), "passed");
    for (const partial of [
      [], rest, rows.filter(({ viewport }) => viewport.width !== 390),
      rows.filter(({ theme }) => theme !== "dark"), [...rest, duplicate], [...rows, first],
    ]) {
      assert.throws(() => parityVerdict(partial), /\[environment-coverage\]/);
    }
    for (const result of [
      { ...first, caseCount: 0 }, { ...first, caseIds: [] },
      { ...first, caseIds: ids.slice(1) }, { ...first, caseIds: [...ids, "extra"] },
      { ...first, caseIds: [...ids.slice(0, -1), firstId] },
    ]) {
      assert.throws(() => parityVerdict([result, ...rest]), /\[case-coverage\]/);
    }
    assert.throws(() => parityVerdict([{ ...first, status: "skipped" }, ...rest]),
      /\[environment-status\]/);
  });

  await test("verification rejects an initially dirty checkout and changes during verification", () => {
    let sha = "candidate";
    let status = " M packages/ui/src/components/atoms/badge/badge.tsx";
    const git = (command: string) => command === "status" ? status : sha;
    assert.throws(() => verifyRevision(git), /\[checkout\].*clean checkout/);
    status = "";
    const initial = verifyRevision(git);
    assert.equal(verifyRevision(git, initial), initial);
    status = "?? packages/ui/scripts/renderers/parity/extra.ts";
    assert.throws(() => verifyRevision(git, initial), /\[checkout\].*clean checkout/);
    status = "";
    sha = "different";
    assert.throws(() => verifyRevision(git, initial), /\[checkout\].*HEAD changed/);
  });

  await test("archive and manifest hash ignore transient edits to the live fixture", async () => {
    const checkout = join(directory, "race-checkout");
    const exportDirectory = join(directory, "race-export");
    await mkdir(checkout);
    await mkdir(exportDirectory);
    const git = gitIn(checkout);
    git("init", "--template=", "--initial-branch=parity-test");
    const fixture = join(checkout, "fixture.css");
    const committed = "main { display: grid; }\n";
    const transient = "main { display: none; }\n";
    await writeFile(fixture, committed);
    git("add", "fixture.css");
    git("-c", "user.name=Parity Self-Test", "-c", "user.email=0+parity@users.noreply.github.com",
      "-c", "commit.gpgsign=false", "commit", "-m", "test: commit parity fixture");
    const sha = verifyRevision(git);
    await writeFile(fixture, transient);
    try {
      const { root, snapshotSha256 } = await archiveRevision(checkout, sha, exportDirectory);
      assert.equal(await readFile(fixture, "utf8"), transient);
      assert.equal(await readFile(join(root, "fixture.css"), "utf8"), committed);
      assert.equal(snapshotSha256, sha256(execFileSync("git", ["archive", "--format=tar", sha], {
        cwd: checkout,
      })));
    } finally {
      await writeFile(fixture, committed);
    }
    assert.equal(verifyRevision(git, sha), sha);
  });

  await test("rejects a served asset that changes after hashing", async () => {
    const publicDirectory = join(directory, "asset-hash");
    await mkdir(publicDirectory);
    const asset = join(publicDirectory, "fixture.css");
    const original = "main { display: grid; }\n";
    await writeFile(asset, original);
    const server = await serve(publicDirectory);
    try {
      assert.deepEqual(server.assetHashes, { "fixture.css": sha256(Buffer.from(original)) });
      await server.verifyAssets();
      await writeFile(asset, "main { display: flex; }\n");
      await assert.rejects(() => server.verifyAssets(), /\[asset-hash\] fixture\.css changed/);
    } finally {
      await server.close();
    }
  });
}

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
  const { server, alteredCss } = await withoutUtility(dist, directory, "gap-1.5");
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

  await test("rejects a zero-sized dot when its size utility is missing", async () => {
    const { server } = await withoutUtility(dist, directory, "size-1.5");
    const context = await createContext(browser, environment);
    try {
      const { page, checkErrors } = await openFixture({ ...reference, url: server.url }, environment, [fixture], context);
      await assert.rejects(() => inspect(page), /\[dot-visibility\]/);
      checkErrors();
    } finally {
      await context.close();
      await server.close();
    }
  });

  for (const [name, replaceOriginal, gate] of [
    ["a click redispatched by an inert host", false, /\[click\]/],
    ["a synthetic click replacing the trusted click", true, /\[click-origin\]/],
  ] as const) {
    await test(`rejects ${name}`, async () => {
      const update = cases.find(({ id }) => id === "edge/attributes-and-update");
      assert.ok(update);
      const context = await createContext(browser, environment);
      try {
        await context.route("**/adapter.js", async (route) => {
          const response = await route.fetch();
          await route.fulfill({
            response,
            body: (await response.text()) + "\n" + redispatchingAdapter(replaceOriginal),
          });
        });
        const { page, checkErrors } = await openFixture(reference, environment, [update], context);
        await inspect(page);
        await assert.rejects(() => checkDelegatedClick(page), gate);
        checkErrors();
      } finally {
        await context.close();
      }
    });
  }

  await test("rejects a root handler that cancels the trusted click", async () => {
    const update = cases.find(({ id }) => id === "edge/attributes-and-update");
    assert.ok(update);
    const context = await createContext(browser, environment);
    try {
      const { page, checkErrors } = await openFixture(reference, environment, [update], context);
      await inspect(page);
      await page.locator("#release-badge").evaluate((root) => {
        root.addEventListener("click", (event) => event.preventDefault());
      });
      await assert.rejects(() => checkDelegatedClick(page), /\[click-default\]/);
      checkErrors();
    } finally {
      await context.close();
    }
  });

  await test("rejects an inert host redispatching a click after the update", async () => {
    const update = cases.find(({ id }) => id === "edge/attributes-and-update");
    assert.ok(update);
    const modified = join(directory, "delayed-redispatch");
    await cp(dist, modified, { recursive: true });
    const adapter = join(modified, "adapter.js");
    await writeFile(adapter, (await readFile(adapter, "utf8")) + "\n" + delayedRedispatchingAdapter);
    const server = await serve(modified);
    try {
      await assert.rejects(
        () => runParity(browser, reference, { ...reference, url: server.url }, [update], directory),
        { message: /\[click\]/, actual: 2, expected: 1 },
      );
    } finally {
      await server.close();
    }
  });

  await test("rejects transparent, background-matching and filter-hidden dots", async () => {
    const context = await createContext(browser, environment);
    try {
      const { page, checkErrors } = await openFixture(reference, environment, [fixture], context);
      await inspect(page);
      for (const rule of ["color: transparent", "color: oklch(var(--secondary))", "filter: opacity(0)"]) {
        const style = await page.addStyleTag({
          content: `[data-badge-dot] { ${rule} !important; }`,
        });
        await assert.rejects(() => inspect(page), /\[dot-contrast\]/, rule);
        await style.evaluate((node) => { node.parentNode?.removeChild(node); });
      }
      checkErrors();
    } finally {
      await context.close();
    }
  });

  await test("rejects a changed fill in the #1262 dot exception", async () => {
    const primary = cases.find(({ id }) => id === "matrix/primary/default/dot");
    assert.ok(primary);
    const context = await createContext(browser, environment);
    try {
      const { page, checkErrors } = await openFixture(reference, environment, [primary], context);
      await inspect(page);
      await page.addStyleTag({ content: ":root { --primary: 0.25 0 0; }" });
      await assert.rejects(() => inspect(page), /\[dot-contrast\]/);
      checkErrors();
    } finally {
      await context.close();
    }
  });

  await test("ignores framework comments inside the dot and rejects real children", async () => {
    const context = await createContext(browser, environment);
    try {
      const { page, checkErrors } = await openFixture(reference, environment, [fixture], context);
      const before = await inspect(page);
      await addDotContent(page, "comment");
      assert.deepEqual(await inspect(page), before);
      await addDotContent(page, "text");
      await assert.rejects(() => inspect(page), /\[dot-markup\]/);
      checkErrors();
    } finally {
      await context.close();
    }
  });
}
