// Generated from the webRender definitions. Run pnpm renderers generate wc.
const AUTHORED = 0;
const GENERATED = 1;
const FORWARDED = 2;

/** Mutations made during one adoption. A new root always starts with its own record. */
export class RootOwnership {
  // Only absent attributes can be adopted, so this set records a null original for each name.
  #attributes = new Set<string>();
  #authored = new Set<string>();
  #rendered = new Map<string, number>();
  #suppressed = new Set<string>();
  #authoredAttributes: string[];

  constructor(readonly ownedRoot: HTMLElement, private hostClasses?: DOMTokenList) {
    this.#authoredAttributes = ownedRoot.getAttributeNames();
  }

  attribute(name: string, value: string | null) {
    const root = this.ownedRoot;
    if (this.#authoredAttributes.includes(name) || (!this.#attributes.has(name) && root.hasAttribute(name))) return;
    if (value === null) root.removeAttribute(name);
    else {
      this.#attributes.add(name);
      root.setAttribute(name, value);
    }
  }

  applyRecipe<T extends { rootClass: string }>(resolve: (caller: string) => T) {
    const forwarded = this.readClasses();
    const result = resolve([...forwarded, ...this.#authored].join(" "));
    this.#rendered.clear();
    for (const token of result.rootClass.match(/\S+/g) ?? []) {
      this.#rendered.set(token, this.#authored.has(token) ? AUTHORED : forwarded.has(token) ? FORWARDED : GENERATED);
    }
    this.#writeClasses(result.rootClass);
    return result;
  }

  release() {
    this.readClasses();
    this.#writeClasses([...this.#authored].join(" "));
    for (const name of this.#attributes) this.ownedRoot.removeAttribute(name);
  }

  readClasses() {
    const added = new Set(this.ownedRoot.classList);
    const forwarded = new Set(this.hostClasses);
    for (const [token, kind] of this.#rendered) {
      if (added.delete(token)) continue;
      this.#rendered.delete(token);
      if (kind === AUTHORED) this.#authored.delete(token);
      if (kind !== GENERATED && forwarded.has(token)) this.#suppressed.add(token);
    }
    for (const token of added) {
      this.#authored.add(token);
      this.#rendered.set(token, AUTHORED);
    }
    for (const token of this.#suppressed) if (!forwarded.delete(token)) this.#suppressed.delete(token);
    return forwarded;
  }

  #writeClasses(value: string) {
    if (value || this.#authoredAttributes.includes("class")) this.ownedRoot.className = value;
    else this.ownedRoot.removeAttribute("class");
  }
}
