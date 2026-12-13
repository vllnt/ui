// Generated from the webRender definitions. Run pnpm renderers generate wc.
type Value = string | number | boolean | undefined;
type Properties = Record<string, readonly (string | number)[] | null>;

const classTokens = (value: string) => value.match(/\S+/g) ?? [];

type View<P> = {
  tag(props: P): string;
  classes(props: P, className: string): { rootClass: string; dotClass?: string };
  leading?: { tag: string; attrs: Record<string, string> };
  button?: { slot: keyof P; mirror: readonly string[]; defaultType: string };
};

/** One light-DOM implementation shared by the generated registrations. */
export function element<P extends object>(tag: string, properties: Properties, view: View<P>) {
  const registrations = new WeakMap<CustomElementRegistry, CustomElementConstructor>();
  const fields = Object.entries(properties).map(([name, values]) => ({
    name,
    values,
    attribute: name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`),
  }));
  const inputs = fields.map(({ attribute }) => attribute);
  const mirror = view.button?.mirror ?? [];

  return (registry = customElements) => {
    const existing = registry.get(tag);
    if (existing) {
      if (registrations.get(registry) !== existing) throw new Error(`${tag} is already defined`);
      return existing;
    }

    class LightElement extends HTMLElement {
      static observedAttributes = [...inputs, ...mirror.filter((name) => !inputs.includes(name))];
      #root: HTMLElement | null = null;
      #authored = false;
      #authorClasses = new Set<string>();
      #hostClass = "";
      #renderedClass: string | undefined;
      #ownedAttributes = new Map<string, string>();
      #dot: HTMLElement | undefined;
      #observer = new MutationObserver(() => this.#update());

      get root() { return this.#root; }

      connectedCallback() {
        for (const { name } of fields) {
          if (!Object.hasOwn(this, name)) continue;
          const value: unknown = Reflect.get(this, name);
          Reflect.deleteProperty(this, name);
          Reflect.set(this, name, value);
        }
        this.#update();
      }

      disconnectedCallback() { this.#observer.disconnect(); }

      attributeChangedCallback() {
        if (this.isConnected && this.#root) this.#update();
      }

      #useRoot(tagName: string, slot: boolean) {
        const previous = this.#root;
        const authored = Array.from(this.children).find((child): child is HTMLElement =>
          child instanceof HTMLElement && child !== previous && (slot || child.localName === tagName));
        if (previous?.parentElement === this && (slot || previous.localName === tagName) &&
          (this.#authored || !authored)) return previous;

        const root = authored ?? this.ownerDocument.createElement(tagName);
        const ownedAttributes = new Map<string, string>();
        if (previous?.parentElement === this) {
          if (!authored) {
            for (const { name, value } of previous.attributes) root.setAttribute(name, value);
            root.append(...previous.childNodes);
          } else if (!this.#authored) {
            for (const { name, value } of previous.attributes) {
              // Mirrored values are reapplied from the host, without the fallback's default type.
              if (name === "class" || mirror.includes(name) || root.hasAttribute(name)) continue;
              root.setAttribute(name, value);
              if (this.#ownedAttributes.get(name) === value) ownedAttributes.set(name, value);
            }
            root.prepend(...previous.childNodes);
          }
          previous.replaceWith(root);
        } else if (!authored) {
          this.append(root);
        }
        if (authored || !previous) this.#renderedClass = undefined;
        this.#ownedAttributes = ownedAttributes;
        this.#root = root;
        this.#authored = Boolean(authored);
        return root;
      }

      #applyAttribute(root: HTMLElement, name: string, value: string | null) {
        const current = root.getAttribute(name);
        if (this.#authored && current !== null && current !== this.#ownedAttributes.get(name)) return;
        if (value === null) this.#ownedAttributes.delete(name);
        else this.#ownedAttributes.set(name, value);
        if (current === value) return;
        if (value === null) root.removeAttribute(name);
        else root.setAttribute(name, value);
      }

      #update() {
        const props = Object.fromEntries(fields.map(({ name }) => [name, Reflect.get(this, name)])) as P;
        const { button, leading } = view;
        const root = this.#useRoot(view.tag(props), Boolean(button && props[button.slot]));
        this.#observer.disconnect();
        for (const node of Array.from(this.childNodes)) {
          if (node !== root) root.append(node);
        }
        const currentClass = root.getAttribute("class") ?? "";
        if (currentClass !== this.#renderedClass) {
          const current = new Set(classTokens(currentClass));
          const rendered = new Set(classTokens(this.#renderedClass ?? ""));
          if (this.#renderedClass === undefined) this.#authorClasses.clear();
          // Classes hidden by the merge are absent from both sets. Keep their authored values.
          for (const token of rendered) if (!current.has(token)) this.#authorClasses.delete(token);
          for (const token of current) if (!rendered.has(token)) this.#authorClasses.add(token);
        }
        const hostClass = button ? this.getAttribute("class") : null;
        if (hostClass !== null) this.#hostClass = hostClass;
        if (button) {
          for (const name of mirror) {
            this.#applyAttribute(root, name, this.getAttribute(name) ??
              (name === "type" && !this.#authored ? button.defaultType : null));
          }
          for (const name of this.getAttributeNames()) {
            if (inputs.includes(name) || mirror.includes(name)) continue;
            if (name !== "class") this.#applyAttribute(root, name, this.getAttribute(name));
            this.removeAttribute(name);
          }
        }
        const className = [this.#hostClass, ...this.#authorClasses].filter(Boolean).join(" ");
        const { rootClass, dotClass } = view.classes(props, className);
        this.#renderedClass = rootClass;
        if (rootClass) root.setAttribute("class", rootClass);
        else root.removeAttribute("class");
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
          this.#observer.observe(root, { attributes: true, attributeFilter: ["class"] });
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
