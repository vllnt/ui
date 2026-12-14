// Generated from the webRender definitions. Run pnpm renderers generate wc.
const owners = new WeakMap<HTMLElement, RootOwnership>();

/** Tracks the output of one adoption so the next owner sees only the child's inputs. */
export class RootOwnership {
  #attributes = new Map<string, string | null>();
  #authoredAttributes: string[];
  #caller: Set<string>;
  #rendered = new Set<string>();

  constructor(readonly ownedRoot: HTMLElement) {
    owners.get(ownedRoot)?.release();
    owners.set(ownedRoot, this);
    this.#authoredAttributes = ownedRoot.getAttributeNames();
    this.#caller = new Set(ownedRoot.classList);
  }

  get ownsRoot() {
    return owners.get(this.ownedRoot) === this;
  }

  applyAttributes(values: ReadonlyMap<string, string>) {
    if (!this.ownsRoot) return;
    for (const [name, original] of this.#attributes) {
      if (values.has(name)) continue;
      this.#restore(name, original);
      this.#attributes.delete(name);
    }
    for (const [name, value] of values) {
      if (this.#authoredAttributes.includes(name)) continue;
      const original = this.ownedRoot.getAttribute(name);
      if (!this.#attributes.has(name)) this.#attributes.set(name, original);
      if (original !== value) this.ownedRoot.setAttribute(name, value);
    }
  }

  applyRecipe<T extends { rootClass: string }>(resolve: (caller: string) => T, host: string) {
    const result = resolve(host + " " + [...this.#readCaller()].join(" "));
    if (this.ownsRoot) {
      this.#rendered = new Set(result.rootClass.match(/\S+/g));
      this.#writeClasses(result.rootClass);
    }
    return result;
  }

  release() {
    if (!this.ownsRoot) return;
    this.#writeClasses([...this.#readCaller()].join(" "));
    for (const [name, original] of this.#attributes) this.#restore(name, original);
    owners.delete(this.ownedRoot);
  }

  #restore(name: string, original: string | null) {
    if (original === null) this.ownedRoot.removeAttribute(name);
    else this.ownedRoot.setAttribute(name, original);
  }

  #readCaller() {
    const live = new Set(this.ownedRoot.classList);
    for (const token of this.#rendered) if (!live.delete(token)) this.#caller.delete(token);
    for (const token of live) this.#caller.add(token);
    return this.#caller;
  }

  #writeClasses(value: string) {
    if (value || this.#authoredAttributes.includes("class")) this.ownedRoot.className = value;
    else this.ownedRoot.removeAttribute("class");
  }
}
