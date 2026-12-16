// Generated from the webRender definitions. Run pnpm renderers generate wc.
import { type Classes, RootOwnership } from "./root-ownership.js";

type Value = string | number | boolean | undefined;
type Properties = Record<string, readonly (string | number)[] | null>;

/**
 * The view protocol between the generated components and this element. Keys ending in `_` are private to the bundle:
 * the build renames every property that ends in `_` and fails when bundled library code owns one.
 */
type View<P> = {
  tag_(props: P): string;
  classes_(props: P, className: string): Classes;
  leading_?: { tag_: string; attrs_: Record<string, string> };
  button_?: ButtonView<P>;
};

/** Button's host contract. The generated Button supplies the strings, so Badge and Heading never ship them. */
type ButtonView<P> = {
  slotProp_: keyof P;
  /** The named attributes copied to the root. Each one is observed, so every write and removal syncs at once. */
  mirror_: readonly string[];
  defaultType_: string;
  /** The tag prefix of a Web Component that `as-child` cannot adopt as its root. */
  nestedPrefix_: string;
  nestedWarning_: string;
};

/** One light-DOM implementation shared by the generated registrations. */
export function element<P extends object>(tag: string, properties: Properties, view: View<P>) {
  const registrations = new WeakMap<CustomElementRegistry, CustomElementConstructor>();
  const fields = Object.keys(properties);
  const attributes = fields.map((name) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`));
  const mirror = new Set(view.button_?.mirror_);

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

      get root() { return this.#ownership?.ownedRoot_ ?? null; }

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
        this.#ownership?.restore_();
        this.#dot?.remove();
        this.#watch();
      }

      attributeChangedCallback() {
        if (this.isConnected && this.#ownership) this.#update();
      }

      /**
       * Pick the root. A new root is not in the host yet: the returned `place` puts it there once its attributes are
       * written, because a native button autofocuses only when it already has the attribute at insertion. A released
       * `as-child` child stays in the host, and the caller moves it into the new button with the other content.
       */
      #useRoot(tagName: string, slot?: ButtonView<P>): [root: HTMLElement, place?: () => void] {
        const previous = this.root;
        const attached = previous?.parentNode === this;
        const candidates = [...this.children];
        if (slot && attached && !this.#authored) candidates.push(...previous.children);
        const nested = (child: Element) => !!slot && child.localName.startsWith(slot.nestedPrefix_);
        const authored = candidates.find((child): child is HTMLElement =>
          child instanceof HTMLElement && child !== previous && !nested(child) && (!!slot || child.localName === tagName));
        if (slot && !authored && [...this.children].some(nested)) console.warn(slot.nestedWarning_);
        if (!authored && attached && (slot || previous.localName === tagName)) return [previous];

        const root = authored ?? this.ownerDocument.createElement(tagName);
        const wasAuthored = this.#authored;
        /** A released `as-child` child stays in the host as content, and the new `<button>` wraps it. */
        const kept = wasAuthored && !!view.button_ && !authored;
        this.#releaseRoot();
        this.#authored = !!authored;
        if (attached && (!wasAuthored || (!kept && !authored))) {
          root.remove();
          root.prepend(...previous.childNodes);
        }
        return [root, () => {
          if (attached && !kept) previous.replaceWith(root);
          else if (!authored) this.append(root);
        }];
      }

      #releaseRoot() {
        this.#ownership?.release_();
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
        const { button_, leading_ } = view;
        const [root, place] = this.#useRoot(view.tag_(props), button_ && props[button_.slotProp_] ? button_ : undefined);
        const ownership = this.#ownership?.ownsRoot_ ? this.#ownership : (this.#ownership = new RootOwnership(root));
        const values = new Map<string, string>();
        for (const name of mirror) {
          if (this.hasAttribute(name)) values.set(name, this.getAttribute(name)!);
        }
        if (button_ && !this.#authored && !values.has("type")) values.set("type", button_.defaultType_);
        const [, dotClass] = ownership.applyRecipe_((caller) => view.classes_(props, caller), this.className, values);
        place?.();
        for (const node of [...this.childNodes]) {
          if (node !== root) root.append(node);
        }
        if (leading_ && dotClass) {
          if (!this.#dot) {
            this.#dot = this.ownerDocument.createElement(leading_.tag_);
            for (const [key, value] of Object.entries(leading_.attrs_)) this.#dot.setAttribute(key, value);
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
    const constructor = view.button_ ? class extends LightElement {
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
