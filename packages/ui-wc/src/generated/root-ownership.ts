// Generated from the webRender definitions. Run pnpm renderers generate wc.
const owners = new WeakMap<HTMLElement, RootOwnership>();

/** The classes a component resolves: the root's, then the leading dot's when the component has one. */
export type Classes = readonly [root: string, dot?: string];

/**
 * Keeps the only child input for one adoption and restores it before a handoff.
 * Members ending in `_` are the bundle's private protocol. The build renames them and rejects a library that owns one.
 */
export class RootOwnership {
  readonly #snapshot: ReadonlyMap<string, string>;

  constructor(readonly ownedRoot_: HTMLElement) {
    owners.get(ownedRoot_)?.release_();
    this.#snapshot = new Map(Array.from(ownedRoot_.attributes, ({ name, value }) => [name, value]));
    owners.set(ownedRoot_, this);
  }

  get ownsRoot_() {
    return owners.get(this.ownedRoot_) === this;
  }

  applyRecipe_(resolve: (caller: string) => Classes, host: string, forwarded: ReadonlyMap<string, string>) {
    // Match React's slot order: resolve component and host classes before child classes.
    const result = resolve(`${host} ${this.#snapshot.get("class") ?? ""}`);
    if (this.ownsRoot_) {
      const attributes = new Map([...forwarded, ...this.#snapshot]);
      if (result[0] || attributes.has("class")) attributes.set("class", result[0]);
      this.#write(attributes);
    }
    return result;
  }

  restore_() {
    if (this.ownsRoot_) this.#write(this.#snapshot);
  }

  release_() {
    if (!this.ownsRoot_) return;
    this.#write(this.#snapshot);
    owners.delete(this.ownedRoot_);
  }

  #write(attributes: ReadonlyMap<string, string>) {
    for (const name of this.ownedRoot_.getAttributeNames()) {
      if (!attributes.has(name)) this.ownedRoot_.removeAttribute(name);
    }
    for (const [name, value] of attributes) {
      if (this.ownedRoot_.getAttribute(name) !== value) this.ownedRoot_.setAttribute(name, value);
    }
  }
}
