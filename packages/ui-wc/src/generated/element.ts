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
  const fields = Object.keys(properties);
  const attributes = fields.map((name) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`));
  const inputs = new Set(attributes);
  const mirror = new Set(view.button?.mirror);

  return (registry = customElements) => {
    const existing = registry.get(tag);
    if (existing) {
      if (registrations.get(registry) !== existing) throw new Error(`${tag} is already defined`);
      return existing;
    }

    class LightElement extends HTMLElement {
      static observedAttributes = [...new Set([...inputs, ...mirror])];
      #authored = false;
      #ownership: RootOwnership | undefined;
      #transferred = new Map<string, string>();
      #pending = new Set<string>();
      #dot: HTMLElement | undefined;
      #observer = new MutationObserver((records) => this.#update(records));

      get root() { return this.#ownership?.ownedRoot ?? null; }

      connectedCallback() {
        const instance = this as unknown as Record<string, Value>;
        for (const name of fields) {
          if (!Object.hasOwn(this, name)) continue;
          const value = instance[name];
          delete instance[name];
          instance[name] = value;
        }
        this.#update();
      }

      attributeChangedCallback() {
        if (this.isConnected && this.#ownership) this.#update();
      }

      #useRoot(tagName: string, slot: boolean) {
        const previous = this.root;
        const attached = previous?.parentNode === this;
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
        this.#authored = !!authored;
        return root;
      }

      #releaseRoot() {
        this.#ownership?.release();
        this.#ownership = undefined;
        this.#dot?.remove();
      }

      #update(records = this.#observer.takeRecords()) {
        for (const { attributeName } of records) if (attributeName) this.#pending.add(attributeName);
        if (!this.isConnected) {
          // Keep the adoption during DOM moves and collect host changes until reconnection.
          if (this.root?.parentNode === this) this.#ownership!.readClasses();
          else {
            this.#releaseRoot();
            this.#watch();
          }
          return;
        }
        const instance = this as unknown as Record<string, Value>;
        const props = Object.fromEntries(fields.map((name) => [name, instance[name]])) as P;
        const { button, leading } = view;
        const root = this.#useRoot(view.tag(props), !!(button && props[button.slotProp]));
        if (!this.#ownership) {
          this.#ownership = new RootOwnership(root, button && this.classList);
          for (const [name, value] of this.#transferred) this.#ownership.attribute(name, value);
          if (button) for (const name of [...this.getAttributeNames(), "type"]) this.#pending.add(name);
        }
        const ownership = this.#ownership;
        for (const node of [...this.childNodes]) {
          if (node !== root) root.append(node);
        }
        if (button) {
          for (const name of this.#pending) {
            // Keep class as an input so DOMTokenList can change individual forwarded tokens.
            if (name === "class") continue;
            const value = this.getAttribute(name);
            if (!mirror.has(name)) {
              if (inputs.has(name)) continue;
              this.removeAttribute(name);
              if (value === null) this.#transferred.delete(name);
              else this.#transferred.set(name, value);
            }
            ownership.attribute(name, value ?? (name === "type" && !this.#authored ? button.defaultType : null));
          }
        }
        this.#pending.clear();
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
        this.#watch(root);
      }

      #watch(root?: HTMLElement) {
        this.#observer.disconnect();
        this.#observer.observe(this, { childList: true, attributes: !!view.button });
        if (root) this.#observer.observe(root, { attributeFilter: ["class"] });
      }
    }

    for (const [index, name] of fields.entries()) {
      const attribute = attributes[index]!;
      const values = properties[name]!;
      Object.defineProperty(LightElement.prototype, name, {
        get(this: HTMLElement): Value {
          const value = this.getAttribute(attribute);
          return values ? values.find((candidate) => `${candidate}` === value) : value !== null;
        },
        set(this: HTMLElement, value: Value) {
          if (!values) this.toggleAttribute(attribute, !!value);
          else if (value == null) this.removeAttribute(attribute);
          else this.setAttribute(attribute, String(value));
        },
      });
    }
    const constructor = view.button ? class extends LightElement {
      override click() {
        const root = this.root;
        if (root && !this.hasAttribute("disabled") && !root.matches(":disabled,[disabled]")) root.click();
      }
    } : LightElement;
    registry.define(tag, constructor);
    registrations.set(registry, constructor);
    return constructor;
  };
}
