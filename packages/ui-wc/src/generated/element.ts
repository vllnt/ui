// Generated from the webRender definitions. Run pnpm renderers generate wc.
import { RootOwnership } from "./root-ownership.js";

type Value = string | number | boolean | undefined;
type Properties = Record<string, readonly (string | number)[] | null>;

type View<P> = {
  tag(props: P): string;
  classes(props: P, className: string): { rootClass: string; dotClass?: string };
  leading?: { tag: string; attrs: Record<string, string> };
  button?: { slotProp: keyof P; mirror: readonly string[]; defaultType: string };
};

/** One light-DOM implementation shared by the generated registrations. */
export function element<P extends object>(tag: string, properties: Properties, view: View<P>) {
  const registrations = new WeakMap<CustomElementRegistry, CustomElementConstructor>();
  const fields = Object.entries(properties).map(([name, values]) => ({
    name,
    values,
    attribute: name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`),
  }));
  const inputs = new Set(fields.map(({ attribute }) => attribute));
  const mirror = view.button?.mirror ?? [];

  return (registry = customElements) => {
    const existing = registry.get(tag);
    if (existing) {
      if (registrations.get(registry) !== existing) throw new Error(`${tag} is already defined`);
      return existing;
    }

    class LightElement extends HTMLElement {
      static observedAttributes = [...new Set([...inputs, ...mirror])];
      #root: HTMLElement | null = null;
      #authored = false;
      #ownership: RootOwnership | undefined;
      #transferred = new Map<string, string>();
      #dot: HTMLElement | undefined;
      #observer = new MutationObserver((records) => this.#update(records));

      get root() { return this.#root; }

      connectedCallback() {
        const instance = this as unknown as Record<string, Value>;
        for (const { name } of fields) {
          if (!Object.hasOwn(this, name)) continue;
          const value = instance[name];
          delete instance[name];
          instance[name] = value;
        }
        this.#update();
      }

      disconnectedCallback() {
        this.#observer.disconnect();
        this.#releaseRoot();
      }

      attributeChangedCallback() {
        if (this.isConnected && this.#root) this.#update();
      }

      #useRoot(tagName: string, slot: boolean) {
        const previous = this.#root;
        const attached = previous?.parentElement === this;
        const candidates = [...this.children];
        if (slot && attached && !this.#authored) candidates.push(...previous.children);
        const authored = candidates.find((child): child is HTMLElement =>
          child instanceof HTMLElement && child !== previous && (slot || child.localName === tagName));
        if (!authored && attached && (slot || previous.localName === tagName)) return previous;

        const root = authored ?? this.ownerDocument.createElement(tagName);
        this.#releaseRoot();
        if (attached) {
          if (!this.#authored || (!view.button && !authored)) {
            root.remove();
            root.prepend(...previous.childNodes);
          }
          previous.replaceWith(root);
        } else if (!authored) {
          this.append(root);
        }
        this.#authored = Boolean(authored);
        return (this.#root = root);
      }

      #releaseRoot() {
        this.#ownership?.release();
        this.#ownership = undefined;
        this.#dot?.remove();
      }

      #update(records = this.#observer.takeRecords()) {
        this.#observer.disconnect();
        const instance = this as unknown as Record<string, Value>;
        const props = Object.fromEntries(fields.map(({ name }) => [name, instance[name]])) as P;
        const { button, leading } = view;
        const root = this.#useRoot(view.tag(props), Boolean(button && props[button.slotProp]));
        if (!this.#ownership) {
          this.#ownership = new RootOwnership(root, button && this.classList);
          for (const [name, value] of this.#transferred) this.#ownership.attribute(name, value);
        }
        const ownership = this.#ownership;
        for (const node of Array.from(this.childNodes)) {
          if (node !== root) root.append(node);
        }
        if (button) {
          // A caller may cancel a host write before the observer moves it to the root.
          const names = new Set([...mirror, ...this.getAttributeNames(), ...records.map(({ attributeName }) => attributeName)]);
          for (const name of names) {
            // Keep class as an input so DOMTokenList can change individual forwarded tokens.
            if (!name || name === "class") continue;
            let value = this.getAttribute(name);
            if (mirror.includes(name)) {
              if (name === "type" && !this.#authored) value ??= button.defaultType;
            } else if (inputs.has(name)) continue;
            else if (value === null) this.#transferred.delete(name);
            else {
              this.#transferred.set(name, value);
              this.removeAttribute(name);
            }
            ownership.attribute(name, value);
          }
        }
        const { dotClass } = ownership.applyRecipe((caller) => view.classes(props, caller));
        if (leading && dotClass) {
          if (!this.#dot) {
            this.#dot = this.ownerDocument.createElement(leading.tag);
            for (const [key, value] of Object.entries(leading.attrs)) this.#dot.setAttribute(key, value);
          }
          this.#dot.className = dotClass;
          if (root.firstChild !== this.#dot) root.prepend(this.#dot);
        } else {
          this.#dot?.remove();
        }
        if (this.isConnected) {
          this.#observer.observe(this, { childList: true, attributes: Boolean(button) });
          this.#observer.observe(root, { attributeFilter: ["class"] });
        }
      }
    }

    for (const { name, attribute, values } of fields) {
      Object.defineProperty(LightElement.prototype, name, {
        get(this: HTMLElement): Value {
          if (values === null) return this.hasAttribute(attribute);
          const value = this.getAttribute(attribute);
          return values.find((candidate) => String(candidate) === value);
        },
        set(this: HTMLElement, value: Value) {
          if (values === null) this.toggleAttribute(attribute, Boolean(value));
          else if (value == null) this.removeAttribute(attribute);
          else this.setAttribute(attribute, String(value));
        },
      });
    }
    const constructor = view.button ? class extends LightElement {
      override click() {
        const root = this.root;
        if (root && !this.hasAttribute("disabled") && !root.matches(":disabled, [disabled]")) root.click();
      }
    } : LightElement;
    registry.define(tag, constructor);
    registrations.set(registry, constructor);
    return constructor;
  };
}
