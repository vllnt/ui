// Generated from the webRender definitions. Run pnpm renderers generate wc.
import { RootOwnership } from "./root-ownership.js";

type Value = string | number | boolean | undefined;
type Properties = Record<string, readonly (string | number)[] | null>;

type View<P> = {
  tag(props: P): string;
  classes(props: P, className: string): { rootClass: string; dotClass?: string };
  leading?: { tag: string; attrs: Record<string, string> };
  button?: ButtonView<P>;
};

/** Button's host contract. The generated Button supplies the strings, so Badge and Heading never ship them. */
type ButtonView<P> = {
  slotProp: keyof P;
  /** The named attributes copied to the root. Each one is observed, so every write and removal syncs at once. */
  mirror: readonly string[];
  defaultType: string;
  /** The tag prefix of a Web Component that `as-child` cannot adopt as its root. */
  nestedPrefix: string;
  nestedWarning: string;
};

/** One light-DOM implementation shared by the generated registrations. */
export function element<P extends object>(tag: string, properties: Properties, view: View<P>) {
  const registrations = new WeakMap<CustomElementRegistry, CustomElementConstructor>();
  const fields = Object.keys(properties);
  const attributes = fields.map((name) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`));
  const mirror = new Set(view.button?.mirror);

  return (registry = customElements) => {
    const existing = registry.get(tag);
    if (existing) {
      if (registrations.get(registry) !== existing) throw new Error(`${tag} is already defined`);
      return existing;
    }

    class LightElement extends HTMLElement {
      static observedAttributes = [...new Set([...attributes, ...mirror, "class"])];
      #authored = false;
      #ownership: RootOwnership | undefined;
      #dot: HTMLElement | undefined;
      #observer = new MutationObserver(() => this.#update());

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

      disconnectedCallback() {
        // Restore the child while detached and retain its snapshot for a same-root move.
        this.#update();
        this.#ownership?.restore();
        this.#dot?.remove();
        this.#watch();
      }

      attributeChangedCallback() {
        if (this.isConnected && this.#ownership) this.#update();
      }

      #useRoot(tagName: string, slot?: ButtonView<P>) {
        const previous = this.root;
        const attached = previous?.parentNode === this;
        const candidates = [...this.children];
        if (slot && attached && !this.#authored) candidates.push(...previous.children);
        const nested = (child: Element) => !!slot && child.localName.startsWith(slot.nestedPrefix);
        const authored = candidates.find((child): child is HTMLElement =>
          child instanceof HTMLElement && child !== previous && !nested(child) && (!!slot || child.localName === tagName));
        if (slot && !authored && [...this.children].some(nested)) console.warn(slot.nestedWarning);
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

      #update() {
        if (!this.isConnected) {
          if (this.root?.parentNode !== this) this.#releaseRoot();
          return;
        }
        const instance = this as unknown as Record<string, Value>;
        const props = Object.fromEntries(fields.map((name) => [name, instance[name]])) as P;
        const { button, leading } = view;
        const root = this.#useRoot(view.tag(props), button && props[button.slotProp] ? button : undefined);
        if (!this.#ownership?.ownsRoot) this.#ownership = new RootOwnership(root);
        const ownership = this.#ownership;
        for (const node of [...this.childNodes]) {
          if (node !== root) root.append(node);
        }
        const values = new Map<string, string>();
        for (const name of this.getAttributeNames()) {
          if (mirror.has(name)) values.set(name, this.getAttribute(name)!);
        }
        if (button && !this.#authored && !values.has("type")) values.set("type", button.defaultType);
        const { dotClass } = ownership.applyRecipe((caller) => view.classes(props, caller), this.className, values);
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
        this.#observer.observe(this, { childList: true });
        if (root) this.#observer.observe(root, { attributes: true });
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
        if (root?.parentNode === this && !this.hasAttribute("disabled") && !root.matches(":disabled,[disabled]")) root.click();
      }
    } : LightElement;
    registry.define(tag, constructor);
    registrations.set(registry, constructor);
    return constructor;
  };
}
