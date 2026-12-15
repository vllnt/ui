// Generated from the webRender definitions. Run pnpm renderers generate wc.
const owners = new WeakMap<HTMLElement, RootOwnership>();

/** Keeps the only child input for one adoption and restores it before a handoff. */
export class RootOwnership {
  readonly #snapshot: ReadonlyMap<string, string>;

  constructor(readonly ownedRoot: HTMLElement) {
    owners.get(ownedRoot)?.release();
    this.#snapshot = new Map(Array.from(ownedRoot.attributes, ({ name, value }) => [name, value]));
    owners.set(ownedRoot, this);
  }

  get ownsRoot() {
    return owners.get(this.ownedRoot) === this;
  }

  applyRecipe<T extends { rootClass: string }>(
    resolve: (caller: string) => T, host: string, forwarded: ReadonlyMap<string, string>,
  ) {
    // Match React's slot order: resolve component and host classes before child classes.
    const result = resolve(`${host} ${this.#snapshot.get("class") ?? ""}`);
    if (this.ownsRoot) {
      const attributes = new Map([...forwarded, ...this.#snapshot]);
      if (result.rootClass || attributes.has("class")) attributes.set("class", result.rootClass);
      this.#write(attributes);
    }
    return result;
  }

  restore() {
    if (this.ownsRoot) this.#write(this.#snapshot);
  }

  release() {
    if (!this.ownsRoot) return;
    this.#write(this.#snapshot);
    owners.delete(this.ownedRoot);
  }

  #write(attributes: ReadonlyMap<string, string>) {
    for (const name of this.ownedRoot.getAttributeNames()) {
      if (!attributes.has(name)) this.ownedRoot.removeAttribute(name);
    }
    for (const [name, value] of attributes) {
      if (this.ownedRoot.getAttribute(name) !== value) this.ownedRoot.setAttribute(name, value);
    }
  }
}
