import * as React from "react";

import {
  mergeProps,
  renderElement,
  type RenderProp,
} from "@ui-sdk/react/primitive";

import type { Material } from "./material";
import { named } from "./named";
import {
  activeHTMLElement,
  type AsChildProps,
  asChildProps,
  assignRef,
  autoFocusEvent,
  type ButtonValueProps,
  closeAutoFocus,
  type DataAttributes,
  type NarrowPartProps,
  openAutoFocus,
  openState,
  useLazyElementRef,
  withDataAttributes,
} from "./ui-sdk";
import {
  DialogFocusMoveContext,
  DismissContext,
  type DismissHandlers,
  keepOpenForCtrlClick,
  restoreFocus,
  useDialogFocusMove,
  useDismissRoot,
  useEndPressAtOnce,
  useFocusOutside,
  useRegisterDismissHandlers,
} from "./ui-sdk-dismiss";
import { releaseClosingLayer } from "./ui-sdk-layers";
import { cn } from "./utils";

/**
 * Radix dialog parts on ui-sdk, shared by the dialog, alert dialog, sheet and
 * drawer. `dialogRoot`, `dialogTrigger` and the other `dialog*` builders make
 * the parts that differ in nothing but their class strings; `useDialogPopup`
 * is what every content panel shares.
 *
 * Each dialog calls a builder per part with its own ui-sdk part and class
 * strings, so the DOM stays what each Radix-based atom rendered. Class strings
 * stay in the atoms, where Tailwind sees them. A builder has no shared state:
 * the atoms call it as a pure annotated call, so a bundler drops the parts a
 * page does not import, and `DialogHeader` does not pull in the ui-sdk dialog.
 */

type Part = React.JSXElementConstructor<never>;

/** What the backdrop takes from its dialog: its class strings. */
type OverlayLook = {
  /** Material of the backdrop when the caller passes none. Without one, the backdrop is the plain dimming veil. */
  material?: Material;
  /** Layout and animation of the backdrop. */
  veil: string;
  /** Extra attributes on the backdrop, like vaul's marker. */
  veilAttributes?: DataAttributes;
};

/** The props of a ui-sdk part. */
type PropsOf<Component> = Component extends (props: infer Props) => unknown
  ? Props
  : never;

type PartProps<TPart extends Part> = AsChildProps &
  NarrowPartProps<PropsOf<TPart>>;

type DialogRootProps<TRoot extends Part> = Omit<
  PropsOf<TRoot>,
  "onOpenChange"
> & {
  onOpenChange?: (open: boolean) => void;
};

type DialogOverlayProps<TBackdrop extends Part> = PartProps<TBackdrop> & {
  /** Keeps the veil in the page while closed. It has no effect: ui-sdk keeps the backdrop mounted until its exit animation ends. */
  forceMount?: true;
  /**
   * Draws the veil as a glass scrim (or a solid one). Without it the veil is
   * the dialog's own: glass for a dialog, a plain dim for the others.
   */
  material?: Material;
};

/** Where a dialog renders: an element or a fragment, or `null` for `document.body`. */
type PortalContainer = DocumentFragment | Element | null;

type DialogPortalProps = {
  children?: React.ReactNode;
  /**
   * Element (or fragment) the overlay and the panel render into, instead of
   * `document.body`. `null` means `document.body`, as in Radix: a ref's
   * `current` is `null` on the first render.
   */
  container?: PortalContainer;
  /** Radix-compatible: accepted, use `forceMount` on the content. */
  forceMount?: true;
};

type Named<Props extends object, Result> = ((props: Props) => Result) & {
  displayName: string;
};

type LoosePart = React.ComponentType<Record<string, unknown>>;

/** The part with the loose props the factory hands it. Public types stay the part's own. */
const loose = (part: Part) => part as LoosePart;

type LooseProps = Record<string, unknown> & {
  asChild?: boolean;
  children?: React.ReactNode;
  className?: string;
};

/** A part that takes `asChild` and a base class, like a title or a description. */
function textPart(Part: LoosePart, base: string) {
  return function TextPart({
    asChild,
    children,
    className,
    ...props
  }: LooseProps) {
    const slot = asChildProps({ asChild, children });

    return (
      <Part className={cn(base, className)} render={slot.render} {...props}>
        {slot.children}
      </Part>
    );
  };
}

/** A close button's `value`, as an HTML button takes it. */
type CloseValueProps = { value?: number | readonly string[] | string };

/** The `value` as the string a button's attribute holds. */
function valueText(value: CloseValueProps["value"]): string | undefined {
  if (typeof value === "number") {
    return String(value);
  }
  return typeof value === "string" || value === undefined
    ? value
    : value.join(",");
}

/**
 * A `render` that writes `value` on the close button. ui-sdk keeps a close
 * button's `value` as what the dialog closes with and leaves the attribute
 * off, which Radix's button had.
 */
function withValueAttribute(
  value: string,
  render?: RenderProp<object>,
): RenderProp<object> {
  return (props, state) =>
    renderElement("button", { ...props, value }, render, state);
}

/** A part with `asChild` as its one extra prop, like a close button. */
function closePart(Part: LoosePart) {
  return function ClosePart({
    asChild,
    children,
    value,
    ...props
  }: CloseValueProps & LooseProps) {
    const slot = asChildProps({ asChild, children });
    const text = valueText(value);

    return (
      <Part
        render={
          text === undefined
            ? slot.render
            : withValueAttribute(text, slot.render)
        }
        {...props}
        {...(text === undefined ? {} : { value: text })}
      >
        {slot.children}
      </Part>
    );
  };
}

/** A static element with a base class, like a header or a footer. */
function boxPart(base: string) {
  return function BoxPart({
    className,
    ...props
  }: React.HTMLAttributes<HTMLDivElement>) {
    return <div className={cn(base, className)} {...props} />;
  };
}

/** Lets a `*Portal` tell the root where the overlay and the panel render. */
const PortalRegistryContext = /* @__PURE__ */ React.createContext<
  ((container?: PortalContainer) => void) | undefined
>(undefined);

/** Where a dialog root keeps its trigger, for the panel to return focus to. */
const TriggerContext =
  /* @__PURE__ */ React.createContext<null | React.RefObject<HTMLElement | null>>(
    null,
  );

const unsubscribeNever = (): void => undefined;
const subscribeNever = (): (() => void) => unsubscribeNever;
const documentBody = (): Element => document.body;
const noBody = (): undefined => undefined;

/** `document.body`, or `undefined` while rendering on the server. */
function useBodyContainer(): Element | undefined {
  return React.useSyncExternalStore(subscribeNever, documentBody, noBody);
}

/**
 * The root: holds the open state and runs the content's dismissal callbacks.
 * The overlay and the panel render into `document.body`, as Radix's portal
 * did, so a dialog inside a `<form>` does not nest forms. A `container` on the
 * root or on a `*Portal` picks another target; `container={null}` means
 * `document.body`. ui-sdk hands that target to every popup inside the panel (a
 * select, a menu, a popover), so they render into it too, not in place.
 */
function rootPart(Part: LoosePart) {
  return function RootPart({
    container,
    onOpenChange,
    ...props
  }: Record<string, unknown> & {
    container?: PortalContainer;
    onOpenChange?: (open: boolean) => void;
  }) {
    const dismiss = useDismissRoot((open) => {
      onOpenChange?.(open);
    });
    const [portalled, setPortalled] = React.useState<
      PortalContainer | undefined
    >();
    const body = useBodyContainer();
    const focusMoving = React.useRef(false);
    const trigger = React.useRef<HTMLElement | null>(null);

    return (
      <DismissContext value={dismiss.ref}>
        <DialogFocusMoveContext value={focusMoving}>
          <TriggerContext value={trigger}>
            <PortalRegistryContext value={setPortalled}>
              <Part
                container={container ?? portalled ?? body}
                onOpenChange={dismiss.handleOpenChange}
                {...props}
              />
            </PortalRegistryContext>
          </TriggerContext>
        </DialogFocusMoveContext>
      </DismissContext>
    );
  };
}

/** The trigger, with the Radix `data-state` attribute. */
function triggerPart(Part: LoosePart) {
  return function TriggerPart({
    asChild,
    children,
    ref,
    ...props
  }: LooseProps & { ref?: React.Ref<HTMLElement> }) {
    const slot = asChildProps({ asChild, children });
    const registry = React.use(TriggerContext);
    const remember = React.useCallback(
      (node: HTMLElement | null) => {
        if (registry && node) {
          registry.current = node;
        }
        assignRef(ref, node);
      },
      [ref, registry],
    );

    return (
      <Part
        ref={remember}
        render={withDataAttributes("button", openState, slot.render)}
        {...props}
      >
        {slot.children}
      </Part>
    );
  };
}

/** What ui-sdk writes on a popup while its exit runs. */
const EXIT_RUNNING = "data-ending-style";

/**
 * The animations of an element, as the browser reports them, except during
 * its exit: then a call for the subtree gets the animations of the element
 * itself and its pseudo-elements, such as `::backdrop`, and none of its content.
 */
function animationsOf(
  element: Element,
  options?: GetAnimationsOptions,
): Animation[] {
  const all = Element.prototype.getAnimations;
  if (typeof all !== "function") {
    return [];
  }
  const animations = all.call(element, options);

  return options?.subtree && element.hasAttribute(EXIT_RUNNING)
    ? animations.filter(
        ({ effect }) =>
          effect !== null && "target" in effect && effect.target === element,
      )
    : animations;
}

/**
 * Has a closing modal leave the page once its own exit ends, as with Radix.
 * When a popup starts to close, ui-sdk asks the element for the animations of
 * its whole subtree and keeps it, and its veil, in the page until the last one
 * ends. A progress bar that fills over 20 s inside a panel held the panel for
 * 20 s. During the exit, this element answers with its own animations.
 * An endless animation inside never held it, and a zero or reduced-motion
 * exit still ends at once. Use it as a ref on the panel and on the veil.
 *
 * Temporary: removed once ui-sdk waits for the element's own exit and not its
 * subtree (#826 option 1).
 *
 * @experimental
 * @param element - The element a part rendered, or `null` on unmount.
 */
function waitForOwnExit(element: HTMLElement | null): void {
  if (!element) {
    return;
  }
  Object.defineProperty(element, "getAnimations", {
    configurable: true,
    value: (options?: GetAnimationsOptions) => animationsOf(element, options),
    writable: true,
  });
}

/** The veil behind the panel, in the dialog's look. */
function overlayPart(Part: LoosePart, look: OverlayLook) {
  return function OverlayPart({
    asChild,
    children,
    className,
    forceMount: _forceMount,
    material = look.material,
    onClick,
    ...props
  }: LooseProps & {
    forceMount?: true;
    material?: Material;
    onClick?: React.MouseEventHandler<HTMLDivElement>;
  }) {
    const slot = asChildProps({ asChild, children });

    return (
      <Part
        className={cn(
          material ? "vllnt-glass-scrim" : "bg-black/80",
          look.veil,
          className,
        )}
        data-material={material}
        onClick={(event: React.MouseEvent<HTMLDivElement>) => {
          onClick?.(event);
          event.stopPropagation();
        }}
        render={withDataAttributes(
          "div",
          (state: { open: boolean }) => ({
            ...openState(state),
            ...look.veilAttributes,
          }),
          slot.render,
        )}
        {...props}
        ref={mergeProps({ ref: props.ref }, { ref: waitForOwnExit }).ref}
      >
        {slot.children}
      </Part>
    );
  };
}

/**
 * Renders its children as they are and tells the dialog root to render the
 * overlay and the panel into `container`. `forceMount` has no effect: use it
 * on the content.
 */
function portalPart() {
  return function PortalPart({
    children,
    container,
  }: DialogPortalProps): React.ReactNode {
    const register = React.use(PortalRegistryContext);
    React.useLayoutEffect(() => {
      register?.(container);
      return () => {
        register?.();
      };
    }, [container, register]);

    return children;
  };
}

/** The root: holds the open state and runs the content's dismissal callbacks. */
export function dialogRoot<TRoot extends Part>(
  displayName: string,
  Root: TRoot,
): Named<DialogRootProps<TRoot>, React.JSX.Element> {
  return named(displayName, rootPart(loose(Root)));
}

/** The trigger, with the Radix `data-state` attribute. */
export function dialogTrigger<TTrigger extends Part>(
  displayName: string,
  Trigger: TTrigger,
): Named<ButtonValueProps & PartProps<TTrigger>, React.JSX.Element> {
  return named(displayName, triggerPart(loose(Trigger)));
}

/** A close button that takes `asChild`, and a `value` of any type an HTML button takes. */
export function dialogClose<TClose extends Part>(
  displayName: string,
  Close: TClose,
): Named<
  CloseValueProps & Omit<PartProps<TClose>, "value">,
  React.JSX.Element
> {
  return named(displayName, closePart(loose(Close)));
}

/** The portal, kept for compatibility. It renders its children as they are. */
export function dialogPortal(
  displayName: string,
): Named<DialogPortalProps, React.ReactNode> {
  return named(displayName, portalPart());
}

/** The veil behind the panel, in the dialog's look. */
export function dialogOverlay<TBackdrop extends Part>(
  displayName: string,
  Backdrop: TBackdrop,
  look: OverlayLook,
): Named<DialogOverlayProps<TBackdrop>, React.JSX.Element> {
  return named(displayName, overlayPart(loose(Backdrop), look));
}

/** A header or a footer: a static element with the dialog's class. */
export function dialogBox(
  displayName: string,
  className: string,
): Named<React.HTMLAttributes<HTMLDivElement>, React.JSX.Element> {
  return named(displayName, boxPart(className));
}

/** The title, which takes `asChild` and the dialog's class. */
export function dialogTitle<TTitle extends Part>(
  displayName: string,
  Title: TTitle,
  className: string,
): Named<PartProps<TTitle>, React.JSX.Element> {
  return named(displayName, textPart(loose(Title), className));
}

/** The description, which takes `asChild` and the dialog's class. */
export function dialogDescription<TDescription extends Part>(
  displayName: string,
  Description: TDescription,
  className: string,
): Named<PartProps<TDescription>, React.JSX.Element> {
  return named(displayName, textPart(loose(Description), className));
}

/** Both spellings of a modal's open state: `isOpen`/`onClose` and `open`/`onOpenChange`. */
type OpenAliases = {
  isOpen?: boolean;
  onClose?: () => void;
  onOpenChange?: (open: boolean) => void;
  open?: boolean;
};

/**
 * Reads the open state a modal got, in either spelling: `open` and
 * `onOpenChange` win over `isOpen` and `onClose`. Closing calls both callbacks.
 */
function openAliases({ isOpen, onClose, onOpenChange, open }: OpenAliases): {
  handleOpenChange: (open: boolean) => void;
  open: boolean;
} {
  return {
    handleOpenChange: (next) => {
      onOpenChange?.(next);
      if (!next) {
        onClose?.();
      }
    },
    open: open ?? isOpen ?? false,
  };
}

/** The Radix callbacks that move focus; each may call `preventDefault()`. */
type PopupFocusHandlers = {
  /** Radix-compatible: call `preventDefault()` to leave focus where your handler put it. */
  onCloseAutoFocus?: (event: Event) => void;
  /** Radix-compatible: call `preventDefault()` to leave focus where your handler put it. */
  onOpenAutoFocus?: (event: Event) => void;
};

/** How a dialog draws the veil behind its panel. */
type PopupOverlay = "none" | "scrim";

/** The props every dialog panel takes next to the ui-sdk content part's own. */
type DialogContentOptions = AsChildProps &
  PopupFocusHandlers & {
    /**
     * Radix-compatible, no effect. The Radix of 0.3.0 never read it (the prop
     * came with a later dismissable layer): a mouse press outside closed the
     * dialog as it started (pointer down), a touch press on its click. That
     * still holds here, whatever value you pass.
     */
    deferPointerDownOutside?: boolean;
    /** Keeps the panel in the page while closed, like Radix's `forceMount`. */
    forceMount?: boolean;
    /**
     * Veil drawn behind the panel. `"scrim"` (default) dims the page;
     * `"none"` draws nothing, so the page stays fully visible behind the panel.
     * The panel stays modal either way: it traps focus, locks page scroll and
     * hides the page from assistive technology.
     */
    overlay?: PopupOverlay;
  };

type DialogPopupOptions<State extends { open: boolean }> = AsChildProps &
  DismissHandlers &
  PopupFocusHandlers & {
    /** Extra data attributes for the panel, next to `data-state`. */
    attributes?: (state: State) => DataAttributes;
    children?: React.ReactNode;
    /** Where focus lands when the panel opens. Defaults to the panel's first tabbable element. */
    focusTarget?: () => HTMLElement | null;
    forceMount?: boolean;
    /**
     * Whether the caller gives the content part its own `finalFocus`. ui-sdk
     * then moves focus as the dialog starts to close, and the panel does not
     * move it again once it has unmounted.
     */
    hasFinalFocus?: boolean;
    /** The caller's names for the panel: an own `aria-label` replaces the part's `aria-labelledby`. */
    names: { "aria-label"?: string; "aria-labelledby"?: string };
    ref?: React.Ref<HTMLDivElement>;
  };

/**
 * What {@link useDialogPopup} hands a panel, to give to its ui-sdk content part.
 * The panel destructures it: React's ref lint rejects reading these fields off
 * the result object.
 */
type DialogPopup<State> = {
  /**
   * The `finalFocus` of the content part before `returnFocus`: ui-sdk runs the
   * handler as the dialog starts to close, not once it has unmounted. Kept so
   * a panel written against it still compiles; a panel gives `returnFocus`.
   * When ui-sdk calls it, the panel does not run the handler again after the exit.
   */
  closeFocus: ReturnType<typeof closeAutoFocus>;
  /** The `keepMounted` of the content part. */
  keepMounted?: boolean;
  /** The `initialFocus` of the content part. */
  openFocus: ReturnType<typeof openAutoFocus>;
  /** The children to render in the panel: the single child element becomes the panel with `asChild`. */
  panelChildren: React.ReactNode;
  /** The `ref` of the content part. */
  panelReference: React.RefCallback<HTMLDivElement>;
  /** The `render` of the content part. */
  render: RenderProp<State>;
  /** Whether `asChild` made the child element the panel. */
  replaced: boolean;
  /** The `finalFocus` of the content part: `"none"` when a handler returns focus itself. */
  returnFocus?: "none";
};

/** The regions a screen reader announces. ui-sdk leaves them out of `inert` too. */
const LIVE_REGIONS =
  '[aria-live]:not([aria-live="off"]),[role="status"],[role="alert"],[role="log"],output';

/** What modals changed: the `aria-hidden` an element had before, and the count of modals that hide it. */
const hiddenByModals = new WeakMap<
  Element,
  { modals: number; previous: null | string }
>();

function parentOf(node: Node): Node | null {
  const parent = node.parentNode;

  return parent instanceof ShadowRoot ? parent.host : parent;
}

/** The node and its ancestors, up to but not including `body`. */
function pathToBody(node: Node | null, body: Node): Node[] {
  return node && node !== body
    ? [node, ...pathToBody(parentOf(node), body)]
    : [];
}

/** A modal panel: ui-sdk writes `aria-modal` on it. */
const MODAL_PANEL = '[aria-modal="true"]';

/** The veil behind a modal panel. */
const MODAL_VEIL = '[data-slot$="-backdrop"]';

/** Whether the popup is a modal panel, holds one, or is the veil behind one. */
function isModalLayer(element: HTMLElement): boolean {
  return (
    element.matches(`${MODAL_PANEL}, ${MODAL_VEIL}`) ||
    element.querySelector(MODAL_PANEL) !== null
  );
}

/** The veil right before the popup that holds the panel, when there is one. */
function veilOf(panel: HTMLElement): HTMLElement | undefined {
  const before = panel.closest("[popover]")?.previousElementSibling;

  return before instanceof HTMLElement && before.matches(MODAL_VEIL)
    ? before
    : undefined;
}

/**
 * What lies outside a modal panel, as Radix's `hideOthers` saw it: the
 * siblings along the path from the panel up to `body`. The path to a live
 * region stays, so a toast is still announced. So does a popup the browser
 * draws in the top layer, such as a menu or a select: one that opens from
 * inside the panel must stay reachable, and one that is open already looks the
 * same. A modal below the panel is another matter. It goes, with its veil, as
 * Radix hid the dialog under a sheet; the veil of the panel itself stays. A
 * live region inside the panel belongs to the panel and adds no path: its
 * siblings are the panel's own content.
 */
function outsideOf(panel: HTMLElement): HTMLElement[] {
  const { body } = panel.ownerDocument;
  const liveRegions = [
    ...panel.ownerDocument.querySelectorAll(LIVE_REGIONS),
  ].filter((region) => !panel.contains(region));
  const targets: Element[] = [panel, ...liveRegions];
  const path = targets.flatMap((target) => pathToBody(target, body));
  const kept = new Set<Node>(path);
  const own = veilOf(panel);
  const siblings = path.flatMap((node) => [
    ...(node.parentNode?.children ?? []),
  ]);

  return [...new Set(siblings)].filter(
    (element): element is HTMLElement =>
      element instanceof HTMLElement &&
      !kept.has(element) &&
      element !== own &&
      (!element.hasAttribute("popover") || isModalLayer(element)),
  );
}

function hideFromReaders(element: Element): void {
  const mark = hiddenByModals.get(element);
  hiddenByModals.set(element, {
    modals: (mark?.modals ?? 0) + 1,
    previous: mark ? mark.previous : element.getAttribute("aria-hidden"),
  });
  element.setAttribute("aria-hidden", "true");
}

function showToReaders(element: Element): void {
  const mark = hiddenByModals.get(element);
  if (!mark) {
    return;
  }
  if (mark.modals > 1) {
    hiddenByModals.set(element, { ...mark, modals: mark.modals - 1 });

    return;
  }
  hiddenByModals.delete(element);
  if (mark.previous === null) {
    element.removeAttribute("aria-hidden");
  } else {
    element.setAttribute("aria-hidden", mark.previous);
  }
}

/**
 * Hides the page behind a modal panel from assistive technology, as Radix did
 * with `aria-hidden`. ui-sdk marks the same elements `inert`, which a browser
 * honours but role queries (testing tools, some readers) do not.
 *
 * @param panel - The modal panel.
 * @returns A function that gives the page back what it had.
 */
function hideOutside(panel: HTMLElement): () => void {
  const hidden = outsideOf(panel);
  hidden.forEach(hideFromReaders);

  return () => {
    hidden.forEach(showToReaders);
  };
}

/** Whether the panel is a modal that is open: ui-sdk writes `aria-modal` for a modal. */
function isOpenModal(panel: HTMLElement): boolean {
  return (
    panel.getAttribute("aria-modal") === "true" &&
    panel.getAttribute("data-state") === "open"
  );
}

/** Hides a panel that is closing, with its veil, from assistive technology. */
function hideClosing(panel: HTMLElement): () => void {
  const closing = [panel, veilOf(panel)].filter(
    (element): element is HTMLElement => element !== undefined,
  );
  closing.forEach(hideFromReaders);

  return () => {
    closing.forEach(showToReaders);
  };
}

/**
 * Keeps the page hidden from assistive technology while the panel is an open
 * modal. A panel that stays mounted while closed (`forceMount`) hides it each
 * time it opens.
 *
 * The page is back as soon as the modal starts to close, and so is its
 * pointer: the closing panel and its veil go out of reach instead, for readers
 * as well as for the pointer, and ui-sdk's layer for them no longer swallows
 * a press. What the user does during the exit reaches the page.
 *
 * @param panel - The panel element, once rendered.
 * @returns A function that stops watching and gives the page back.
 */
function hideOutsideWhileOpen(panel: HTMLElement): () => void {
  let release: (() => void) | undefined;
  let leave: (() => void) | undefined;
  const sync = (): void => {
    const open = isOpenModal(panel);
    if (open && !release) {
      leave?.();
      leave = undefined;
      release = hideOutside(panel);
    } else if (!open && release) {
      release();
      release = undefined;
      releaseClosingLayer(panel);
      leave = hideClosing(panel);
    }
  };
  sync();
  const observer = new MutationObserver(sync);
  observer.observe(panel, { attributeFilter: ["aria-modal", "data-state"] });

  return () => {
    observer.disconnect();
    release?.();
    leave?.();
  };
}

/** An element focus can return to: in the page, and not behind a modal. */
function canTakeFocus(element: HTMLElement | null | undefined): boolean {
  return !!element && element.isConnected && !element.closest("[inert]");
}

/**
 * Moves focus to the first of the elements the refs hold that can take it, as
 * a closing popup gives it back, so a tooltip around that element stays closed.
 */
function returnFocusTo(
  ...references: (null | React.RefObject<HTMLElement | null | undefined>)[]
): void {
  const target = references
    .map((reference) => reference?.current)
    .find(canTakeFocus);
  if (target) restoreFocus(target);
}

/** The element with focus when the panel mounts, unless that is `body` or inside the panel. */
function focusedOutside(panel: HTMLElement): HTMLElement | undefined {
  const active = activeHTMLElement();

  return active &&
    active !== panel.ownerDocument.body &&
    !panel.contains(active)
    ? active
    : undefined;
}

/**
 * Keeps the page behind a panel hidden from assistive technology while the
 * panel is an open modal. The panel keeps its element in state, and the pass
 * runs once in an effect on that element.
 *
 * @returns The ref callback to give the panel.
 */
function useHiddenPage(): React.RefCallback<HTMLElement> {
  const [panelNode, setPanelNode] = React.useState<HTMLElement | null>(null);
  React.useEffect(
    () => (panelNode ? hideOutsideWhileOpen(panelNode) : undefined),
    [panelNode],
  );

  return setPanelNode;
}

/**
 * What a panel does when it mounts and unmounts, other than render: it hides
 * the page from assistive technology while open, and runs `onCloseAutoFocus`
 * the way Radix did. Radix ran that handler once the content had unmounted,
 * on the content, and `preventDefault()` meant "do not move focus"; without
 * it focus went to the trigger. ui-sdk decides where focus returns when the
 * dialog starts to close, before the exit, so a handler cannot take part in
 * that: the panel tells ui-sdk to leave focus alone and returns it here.
 *
 * A caller's own `finalFocus` has ui-sdk move focus as the dialog starts to
 * close. The handler still runs, and `preventDefault()` still ends it, but the
 * panel does not move focus a second time.
 *
 * The panel hides the page once per element, not once per ref call: a `ref`
 * that changes on each render makes React detach and attach the panel again,
 * and a second pass would hide what joined the page since the first.
 *
 * A panel copied before this change gives ui-sdk the old `closeFocus`, which
 * runs the handler as the dialog starts to close. That call marks the handler
 * as run, and the panel does not run it again after the exit. An inline `ref`
 * attaches the same element again on each render, and that keeps the mark. A
 * new element clears it.
 *
 * @param options - The ref callback the panel passes on, the caller's handler, if any, and whether it gave a `finalFocus`.
 * @returns The ref callback of the panel, the old `closeFocus`, and the `finalFocus` for the content part.
 */
function usePanelLifecycle({
  contentReference,
  hasFinalFocus,
  onCloseAutoFocus,
}: {
  contentReference: React.RefCallback<HTMLDivElement>;
  hasFinalFocus?: boolean;
  onCloseAutoFocus?: (event: Event) => void;
}): {
  closeFocus: ReturnType<typeof closeAutoFocus>;
  panelReference: React.RefCallback<HTMLDivElement>;
  returnFocus?: "none";
} {
  const trigger = React.use(TriggerContext);
  const hidePage = useHiddenPage();
  const latest = React.useRef({ hasFinalFocus, onCloseAutoFocus });
  React.useEffect(() => {
    latest.current = { hasFinalFocus, onCloseAutoFocus };
  });
  const handled = React.useRef(false);
  const panel = React.useRef<HTMLElement | null>(null);
  const opener = React.useRef<HTMLElement | undefined>(undefined);
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const panelReference = React.useCallback(
    (node: HTMLDivElement | null) => {
      hidePage(node);
      contentReference(node);
      clearTimeout(timer.current);
      if (node) {
        if (panel.current !== node) {
          handled.current = false;
        }
        panel.current = node;
        opener.current = focusedOutside(node) ?? opener.current;

        return;
      }
      if (latest.current.onCloseAutoFocus) {
        timer.current = setTimeout(() => {
          const { hasFinalFocus: moved, onCloseAutoFocus: current } =
            latest.current;
          const ran = handled.current;
          handled.current = false;
          if (
            current &&
            !ran &&
            !autoFocusEvent(current, panel.current) &&
            !moved
          ) {
            returnFocusTo(trigger, opener);
          }
        });
      }
    },
    [contentReference, hidePage, trigger],
  );
  const closeNow = closeAutoFocus(onCloseAutoFocus);

  return {
    closeFocus:
      closeNow &&
      (() => {
        handled.current = true;

        return closeNow();
      }),
    panelReference,
    returnFocus: onCloseAutoFocus && !hasFinalFocus ? "none" : undefined,
  };
}

/**
 * What a dialog panel shares: the Radix dismissal and focus callbacks, the
 * element it renders, `asChild`, and the data attributes. The panel gives
 * these to its ui-sdk content part and keeps its own classes, veil and extras.
 */
function useDialogPopup<State extends { open: boolean } = { open: boolean }>({
  asChild,
  attributes,
  children,
  focusTarget,
  forceMount,
  hasFinalFocus,
  names,
  onCloseAutoFocus,
  onEscapeKeyDown,
  onFocusOutside,
  onInteractOutside,
  onOpenAutoFocus,
  onPointerDownOutside,
  ref,
}: DialogPopupOptions<State>): DialogPopup<State> {
  const [content, contentReference] = useLazyElementRef(ref);
  const { closeFocus, panelReference, returnFocus } = usePanelLifecycle({
    contentReference,
    hasFinalFocus,
    onCloseAutoFocus,
  });
  const slot = asChildProps({ asChild, children });
  const ownName =
    names["aria-label"] !== undefined && names["aria-labelledby"] === undefined;
  useRegisterDismissHandlers({
    onEscapeKeyDown,
    onFocusOutside,
    onInteractOutside,
    onPointerDownOutside: (event) => {
      onPointerDownOutside?.(event);
      keepOpenForCtrlClick(event);
    },
  });
  const focus = useFocusOutside(
    { onFocusOutside, onInteractOutside },
    () => content.current,
  );
  useEndPressAtOnce(content);
  useDialogFocusMove(content);
  const render = withDataAttributes(
    "div",
    (state: State) => ({
      ...openState(state),
      ...attributes?.(state),
      ...(ownName ? { "aria-labelledby": undefined } : {}),
    }),
    slot.render,
  );

  return {
    closeFocus,
    keepMounted: forceMount,
    openFocus: openAutoFocus(
      () => content.current,
      onOpenAutoFocus,
      focusTarget,
    ),
    panelChildren: slot.children,
    panelReference,
    render: (props, state) =>
      render(mergeProps(props, focus, { ref: waitForOwnExit }), state),
    replaced: slot.render !== undefined,
    returnFocus,
  };
}

export {
  type CloseValueProps,
  type DialogContentOptions,
  type DialogPopup,
  type OpenAliases,
  openAliases,
  type OverlayLook,
  type PopupFocusHandlers,
  type PopupOverlay,
  useDialogPopup,
  waitForOwnExit,
};
