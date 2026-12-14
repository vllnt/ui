// Generated from the webRender definitions. Run pnpm renderers generate wc.
import { cn } from "./recipe-runtime.js";

const owners = new WeakMap<HTMLElement, RootOwnership>();

/** Tracks the output of one adoption so the next owner sees only the child's inputs. */
export class RootOwnership {
  #attributes = new Set<string>();
  #authored: ReadonlyMap<string, string>;
  #rendered = "";

  constructor(readonly ownedRoot: HTMLElement) {
    owners.get(ownedRoot)?.release();
    owners.set(ownedRoot, this);
    this.#authored = new Map(Array.from(ownedRoot.attributes, ({ name, value }) => [name, value]));
  }

  get ownsRoot() {
    return owners.get(this.ownedRoot) === this;
  }

  applyAttributes(values: ReadonlyMap<string, string>) {
    if (!this.ownsRoot) return;
    for (const name of this.#attributes) {
      if (values.has(name)) continue;
      this.#writeAttribute(name, this.#authored.get(name));
      this.#attributes.delete(name);
    }
    for (const [name, value] of values) {
      this.#attributes.add(name);
      this.#writeAttribute(name, this.#authored.get(name) ?? value);
    }
  }

  applyRecipe<T extends { rootClass: string }>(resolve: (caller: string) => T, host: string) {
    const result = resolve(`${host} ${this.#authored.get("class") ?? ""}`);
    if (this.ownsRoot) this.#writeClasses(result.rootClass);
    return result;
  }

  release() {
    if (!this.ownsRoot) return;
    this.#writeClasses(this.#authored.get("class") ?? "");
    for (const name of this.#attributes) this.#writeAttribute(name, this.#authored.get(name));
    owners.delete(this.ownedRoot);
  }

  #writeAttribute(name: string, value: string | undefined) {
    if (value === undefined) this.ownedRoot.removeAttribute(name);
    else if (this.ownedRoot.getAttribute(name) !== value) this.ownedRoot.setAttribute(name, value);
  }

  #writeClasses(next: string) {
    const authored = this.#authored.get("class");
    const controlled = new Set(`${this.#rendered} ${next} ${authored ?? ""}`.match(/\S+/g));
    const recipe = cn(this.#rendered, next);
    // Preserve unrelated classes without passing them to the recipe resolver.
    const extra = [...this.ownedRoot.classList].filter((token) => !controlled.has(token) &&
      cn(token, recipe).split(" ").includes(token));
    const value = [next, ...extra].filter(Boolean).join(" ");
    this.#writeAttribute("class", value || authored);
    this.#rendered = next;
  }
}
