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
  #authoredAttributes: Set<string>;

  constructor(private root: HTMLElement, private host?: DOMTokenList) {
    this.#authoredAttributes = new Set(root.getAttributeNames());
  }

  attribute(name: string, value: string | null) {
    if (this.#authoredAttributes.has(name) || (!this.#attributes.has(name) && this.root.hasAttribute(name))) return;
    if (value === null) this.root.removeAttribute(name);
    else {
      this.#attributes.add(name);
      this.root.setAttribute(name, value);
    }
  }

  applyRecipe<T extends { rootClass: string }>(resolve: (caller: string) => T) {
    this.#readClassEdits();
    const forwarded = new Set(this.host);
    for (const token of this.#suppressed) if (!forwarded.delete(token)) this.#suppressed.delete(token);
    const result = resolve([...forwarded, ...this.#authored].join(" "));
    this.#rendered.clear();
    for (const token of result.rootClass.match(/\S+/g) ?? []) {
      this.#rendered.set(token, this.#authored.has(token) ? AUTHORED : forwarded.has(token) ? FORWARDED : GENERATED);
    }
    this.#writeClasses(result.rootClass);
    return result;
  }

  release() {
    this.#readClassEdits();
    this.#writeClasses([...this.#authored].join(" "));
    for (const name of this.#attributes) this.root.removeAttribute(name);
  }

  #readClassEdits() {
    const current = this.root.classList;
    for (const [token, kind] of this.#rendered) {
      if (current.contains(token)) continue;
      if (kind === AUTHORED) this.#authored.delete(token);
      if (kind !== GENERATED && this.host?.contains(token)) this.#suppressed.add(token);
    }
    for (const token of current) if (!this.#rendered.has(token)) this.#authored.add(token);
  }

  #writeClasses(value: string) {
    if (value || this.#authoredAttributes.has("class")) this.root.className = value;
    else this.root.removeAttribute("class");
  }
}
