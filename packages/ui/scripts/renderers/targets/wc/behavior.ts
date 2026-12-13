import assert from "node:assert/strict";

import type { Browser, Page } from "playwright";

const markup = `<form id="local"><input name="field" value="initial"><vllnt-button id="inside" type="submit" name="intent" value="save" aria-label="Save" data-test="old">Save</vllnt-button><vllnt-button id="reset" type="reset">Reset</vllnt-button></form>
<form id="remote"><input name="field" value="initial"></form><vllnt-button id="outside" type="submit" form="remote">External save</vllnt-button><vllnt-button id="external-reset" type="reset" form="remote">External reset</vllnt-button>
<vllnt-button id="plain">Plain</vllnt-button><vllnt-button id="slot" as-child class="prior-host-class" aria-label="Host label" title="Host title" type="submit" name="host" value="host"><a href="#saved" class="child-class" aria-label="Child label" title="Child title" name="child" value="child">Details</a></vllnt-button>
<vllnt-badge id="pre" tone="success" dot><span class="caller">Active</span></vllnt-badge><vllnt-badge id="late"></vllnt-badge><vllnt-heading id="heading" level="3">Title</vllnt-heading>`;

type Fault = "redispatch" | "double-forward" | "ignore-disabled" | "synthetic-replacement" | "external-reset" | "stuck-disabled";

async function setup(page: Page, url: string) {
  await page.goto(url);
  await page.evaluate((html) => {
    document.querySelector("main")!.innerHTML = html;
    const badge = document.getElementById("pre")!;
    Reflect.set(badge, "size", "inline");
    const root = badge.firstElementChild!;
    root.addEventListener("check-preserved", () => { badge.dataset.preserved = "true"; });
    const registrations = Reflect.get(window, "wcRegistrations");
    const registered = registrations.defineBadge();
    if (registered !== registrations.defineBadge()) throw new Error("Duplicate registration changed constructor");
    registrations.defineHeading();
    // Keep the host references before Button moves the ids onto the real roots.
    const buttons = Object.fromEntries(["inside", "reset", "outside", "plain", "slot", "external-reset"]
      .map((id) => [id, document.getElementById(id)!]));
    const state = {
      clicks: 0,
      submissions: [] as string[],
      resets: 0,
      during(action: () => void) {
        const previousClicks = this.clicks;
        const previousSubmissions = this.submissions.length;
        action();
        return { clicks: this.clicks - previousClicks, submissions: this.submissions.slice(previousSubmissions) };
      },
    };
    const local = document.getElementById("local")!;
    const remote = document.getElementById("remote")!;
    for (const form of [local, remote]) {
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        const button = (event as SubmitEvent).submitter as HTMLButtonElement;
        state.submissions.push(`${form.id}:${button.name}=${button.value}`);
      });
      form.addEventListener("reset", () => { state.resets++; });
    }
    const main = document.querySelector("main")!;
    main.addEventListener("click", () => { state.clicks++; });
    registrations.defineButton();
    root.dispatchEvent(new Event("check-preserved"));
    Object.assign(window, { wcBehavior: { buttons, state, root } });
  }, markup);
}

async function checkRootUpdates(page: Page) {
  const observed = await page.evaluate(async () => {
    const mount = document.querySelector("main")!;
    const late = document.createElement("vllnt-button");
    late.setAttribute("as-child", "");
    late.setAttribute("id", "details");
    late.setAttribute("aria-label", "Details");
    late.setAttribute("title", "Host title");
    mount.append(late);
    const anchor = document.createElement("a");
    anchor.href = "#details";
    anchor.title = "Child title";
    late.append(anchor);
    await Promise.resolve();
    const transfer = {
      adopted: Reflect.get(late, "root") === anchor,
      id: anchor.id,
      label: anchor.getAttribute("aria-label"),
      title: anchor.title,
      hasDefaultType: anchor.hasAttribute("type"),
    };
    late.setAttribute("aria-label", "Updated details");
    await Promise.resolve();
    const cases = [
      ["vllnt-button", "variant", "destructive", "bg-primary", "bg-destructive"],
      ["vllnt-badge", "variant", "outline", "bg-primary", "text-foreground"],
      ["vllnt-heading", "size", "1", "text-[length:var(--font-size-h2)]", "text-[length:var(--font-size-h1)]"],
    ] as const;
    const classes = await Promise.all(cases.map(async ([tag, prop, value, oldClass, newClass]) => {
      const host = document.createElement(tag);
      mount.append(host);
      const root: HTMLElement = Reflect.get(host, "root");
      const initiallyPresent = root.classList.contains(oldClass);
      root.classList.add("custom");
      await Promise.resolve();
      host.setAttribute(prop, value);
      return { tag, initiallyPresent, oldClass: root.classList.contains(oldClass),
        newClass: root.classList.contains(newClass), custom: root.classList.contains("custom") };
    }));
    return { transfer, updatedLabel: anchor.getAttribute("aria-label"), classes };
  });
  assert.deepEqual(observed, {
    transfer: { adopted: true, id: "details", label: "Details", title: "Child title", hasDefaultType: false },
    updatedLabel: "Updated details",
    classes: ["vllnt-button", "vllnt-badge", "vllnt-heading"].map((tag) =>
      ({ tag, initiallyPresent: true, oldClass: false, newClass: true, custom: true })),
  }, "[root-updates] Late slot transfer and authored class edits");
}

async function checkNativeClick(page: Page, replace: boolean) {
  await page.evaluate((replace) => {
    const { buttons: { inside }, state } = Reflect.get(window, "wcBehavior");
    const root: HTMLButtonElement = inside.root;
    let native: MouseEvent | undefined;
    root.addEventListener("click", (event) => {
      native = event;
      if (replace) {
        event.stopPropagation();
        inside.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      }
    }, { once: true });
    document.querySelector("main")!.addEventListener("click", (event) => {
      state.nativeClick = { sameEvent: event === native, trusted: event.isTrusted, innerTarget: event.target === root };
    }, { once: true });
  }, replace);
  await page.locator("button#inside").click();
  const observed = await page.evaluate(() => {
    const { state } = Reflect.get(window, "wcBehavior");
    const result = { clicks: state.clicks, submissions: state.submissions, ...state.nativeClick };
    state.clicks = 0;
    state.submissions = [];
    return result;
  });
  assert.deepEqual(observed, { clicks: 1, submissions: ["local:intent=save"], sameEvent: true, trusted: true, innerTarget: true },
    "[native-click-origin] The delegate must receive the original native click on the inner button");
}

async function contract(page: Page, fault?: Fault) {
  await checkNativeClick(page, fault === "synthetic-replacement");
  const observed = await page.evaluate(async (fault) => {
    const { buttons, state, root: authoredBadge } = Reflect.get(window, "wcBehavior");
    const { inside, outside, reset, plain, slot } = buttons;
    const badge = document.querySelector("vllnt-badge#pre")!;
    const checks = {
      upgrade: Reflect.get(badge, "root") === authoredBadge && Reflect.get(badge, "size") === "inline" &&
        authoredBadge.firstElementChild?.matches('[data-badge-dot][aria-hidden="true"]') && badge.getAttribute("data-preserved") === "true",
      mirrored: ["type", "name", "value"].every((name) => inside.getAttribute(name) === inside.root.getAttribute(name)),
      moved: !inside.hasAttribute("aria-label") && !inside.hasAttribute("data-test") &&
        inside.root.getAttribute("aria-label") === "Save" && inside.root.dataset.test === "old",
      defaultType: plain.root.type,
      slot: [slot.root.localName, slot.root.getAttribute("href"), slot.root.getAttribute("aria-label"), slot.root.getAttribute("title"), slot.root.getAttribute("name"), slot.root.getAttribute("value")],
    };
    const late = document.getElementById("late")!;
    const lateRoot = document.createElement("span");
    lateRoot.textContent = "Arrived";
    late.append(lateRoot);
    await Promise.resolve();
    const lateUpgrade = Reflect.get(late, "root") === lateRoot;
    badge.remove();
    badge.setAttribute("tone", "danger-solid");
    authoredBadge.className = "changed";
    document.querySelector("main")!.append(badge);
    Reflect.set(badge, "dot", false);
    badge.setAttribute("size", "invalid");
    const reconnected = Reflect.get(badge, "root") === authoredBadge && !badge.hasAttribute("dot") &&
      !authoredBadge.querySelector("[data-badge-dot]") && authoredBadge.classList.contains("changed") &&
      authoredBadge.classList.contains("bg-destructive") && Reflect.get(badge, "size") === undefined;
    inside.setAttribute("data-test", "new");
    inside.setAttribute("name", "updated");
    await Promise.resolve();
    const updated = inside.root.dataset.test === "new" && !inside.hasAttribute("data-test") && inside.root.name === "updated";
    inside.root.removeAttribute("data-test");
    inside.removeAttribute("name");
    const removed = !inside.root.hasAttribute("name") && !inside.root.hasAttribute("data-test");
    inside.setAttribute("name", "intent");
    if (fault === "redispatch") inside.root.addEventListener("click", () => inside.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    const innerClick = state.during(() => inside.root.click());
    if (fault === "double-forward") {
      const click = inside.click.bind(inside);
      inside.click = () => { click(); click(); };
    }
    const hostClick = state.during(() => inside.click());
    const external = state.during(() => outside.click());
    inside.setAttribute("disabled", "false");
    const mirroredDisabled = inside.root.disabled;
    if (fault === "ignore-disabled") inside.click = () => {
      inside.root.disabled = false;
      inside.root.click();
      inside.root.disabled = true;
    };
    const disabled = state.during(() => inside.click());
    const disabledInner = state.during(() => inside.root.click());
    inside.removeAttribute("disabled");
    const reenabled = !inside.root.disabled;
    if (fault === "stuck-disabled") inside.click = () => {};
    const reenabledHost = state.during(() => inside.click());
    const field = document.querySelector<HTMLInputElement>("#local input")!;
    field.value = "changed";
    reset.click();
    const localResets = state.resets;
    const localValue = field.value;
    const remote = document.querySelector<HTMLInputElement>("#remote input")!;
    remote.value = "changed";
    const externalReset = buttons["external-reset"];
    if (fault === "external-reset") externalReset.removeAttribute("form");
    externalReset.click();
    slot.setAttribute("title", "Updated host title");
    slot.className = "current-host-class";
    await Promise.resolve();
    const slotClassUpdated = slot.root.classList.contains("child-class") &&
      slot.root.classList.contains("current-host-class") && !slot.root.classList.contains("prior-host-class");
    return { checks, lateUpgrade, reconnected, updated, removed, innerClick, hostClick, external, mirroredDisabled, disabled,
      disabledInner, reenabled, reenabledHost, slotClassUpdated, reset: [localResets, localValue],
      externalReset: [state.resets - localResets, remote.value], slotTitle: slot.root.getAttribute("title") };
  }, fault);
  assert.deepEqual(observed.innerClick, { clicks: 1, submissions: ["local:intent=save"] }, "[one-native-click]");
  assert.deepEqual(observed.hostClick, { clicks: 1, submissions: ["local:intent=save"] }, "[one-forwarded-submit]");
  assert.deepEqual(observed.disabled, { clicks: 0, submissions: [] }, "[disabled-host-click]");
  assert.deepEqual(observed.disabledInner, { clicks: 0, submissions: [] });
  assert.deepEqual(observed.external, { clicks: 1, submissions: ["remote:="] });
  assert.deepEqual(observed.reset, [1, "initial"]);
  assert.deepEqual(observed.externalReset, [1, "initial"], "[external-reset]");
  assert.deepEqual(observed.reenabledHost, { clicks: 1, submissions: ["local:intent=save"] }, "[reenabled-host-click]");
  assert.deepEqual(observed.checks, { upgrade: true, mirrored: true, moved: true, defaultType: "button",
    slot: ["a", "#saved", "Child label", "Child title", "child", "child"] });
  assert.equal(observed.slotTitle, "Child title");
  for (const name of ["lateUpgrade", "reconnected", "updated", "removed", "mirroredDisabled", "reenabled", "slotClassUpdated"] as const) assert.equal(observed[name], true, name);
}

export async function checkWCBehavior(browser: Browser, url: string) {
  for (const [fault, expected] of [[undefined, undefined], ["redispatch", /\[one-native-click\]/],
    ["double-forward", /\[one-forwarded-submit\]/], ["ignore-disabled", /\[disabled-host-click\]/],
    ["synthetic-replacement", /\[native-click-origin\]/], ["external-reset", /\[external-reset\]/],
    ["stuck-disabled", /\[reenabled-host-click\]/]] as const) {
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    try {
      await setup(page, url);
      if (expected) await assert.rejects(contract(page, fault), expected);
      else {
        await contract(page);
        await checkRootUpdates(page);
      }
      assert.deepEqual(errors, []);
      console.log(fault ? `WC correctly rejected ${fault}: ${expected}` : "WC upgrade, reconnect, attributes, activation, forms and slots passed");
    } finally {
      await page.close();
    }
  }
}
