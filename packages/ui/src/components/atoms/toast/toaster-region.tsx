"use client";

import * as React from "react";

import {
  Toast,
  ToastAction,
  ToastClose,
  type ToastData,
  ToastDescription,
  ToastRegion,
  ToastTitle,
} from "@ui-sdk/react/toast";
import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
  XIcon,
} from "lucide-react";

import { named } from "../../../lib/named";
import { resolveLabels } from "../../../lib/resolve-labels";
import { cn } from "../../../lib/utils";

import { useCloseWhileHidden } from "./toast-hidden";
import { closeAs } from "./toast-records";
import {
  dismissEverywhere,
  type PlacedQueue,
  placedQueues,
  subscribeToPlacedQueues,
} from "./toast-routing";
import { startsSwipe, startSwipe, type SwipeDirection } from "./toast-swipe";
import type {
  ToastAppearance,
  ToastExtras,
  ToastPosition,
} from "./toast-types";
import {
  offsetVariables,
  type ToasterOffset,
  toShortcut,
} from "./toaster-layout";

type ToasterTheme = "dark" | "light" | "system";

type ToasterIcons = Partial<
  Record<
    "close" | "error" | "info" | "loading" | "success" | "warning",
    React.ReactNode
  >
>;

type ToasterProps = Omit<
  React.HTMLAttributes<HTMLElement>,
  "children" | "dir"
> & {
  closeButton?: boolean;
  /** The label of the notifications landmark. */
  containerAriaLabel?: string;
  /** The text direction of the toasts. `"auto"` follows the page. */
  dir?: "auto" | "ltr" | "rtl";
  /** How long toasts show, in ms, unless a toast says otherwise. */
  duration?: number;
  /** Keeps the stack open instead of collapsed. */
  expand?: boolean;
  /** The space between stacked toasts, in px. */
  gap?: number;
  /** The keys that move focus to the toasts, as key codes: `["altKey", "KeyT"]`. */
  hotkey?: string[];
  icons?: ToasterIcons;
  /** Swaps the colors of every toast: dark on a light page, light on a dark one. */
  invert?: boolean;
  /** The icon of loading toasts. `icons.loading` wins over it. */
  loadingIcon?: React.ReactNode;
  /** The distance from the screen edge on narrow screens, as `offset`. */
  mobileOffset?: ToasterOffset;
  /**
   * The distance from the screen edge on wider screens: pixels as a number, a
   * CSS length, or one per edge. `left` and `right` are the start and end edges.
   */
  offset?: ToasterOffset;
  /** Pauses the timers of a hidden page. Off, they keep counting, as in sonner. */
  pauseWhenPageIsHidden?: boolean;
  position?: ToastPosition;
  richColors?: boolean;
  /** The directions in which a swipe dismisses a toast. Without it: toward the edge it sits on, and toward its side, which flips in a right-to-left page. */
  swipeDirections?: SwipeDirection[];
  theme?: ToasterTheme;
  /** What every toast gets, unless the toast sets it itself. */
  toastOptions?: ToastAppearance & { duration?: number };
  /** The most toasts that show at once. */
  visibleToasts?: number;
};

const DEFAULT_ICONS: Required<ToasterIcons> = {
  close: <XIcon size={12} strokeWidth={1.5} />,
  error: <OctagonXIcon className="size-4" />,
  info: <InfoIcon className="size-4" />,
  loading: (
    <Loader2Icon
      className="size-4 animate-spin motion-reduce:[animation-duration:1.5s]"
      data-motion="essential"
    />
  ),
  success: <CircleCheckIcon className="size-4" />,
  warning: <TriangleAlertIcon className="size-4" />,
};

// The page's colour tokens are bare oklch triplets (`--popover: 1 0 0`), so
// each needs the `oklch()` wrapper to be a colour the toast can paint with.
const BASE_VARIABLES = {
  "--border-radius": "var(--radius)",
  "--normal-bg": "oklch(var(--popover))",
  "--normal-border": "oklch(var(--border))",
  "--normal-text": "oklch(var(--popover-foreground))",
};

// The colors that follow the Toaster's `theme` prop rather than the page. The
// light text colors are sonner's, darkened enough to reach 4.5:1 on
// their backgrounds (WCAG AA). The description is not here: it sits on the
// page's popover color, so it follows the page (`DESCRIPTION_CLASS`).
const PALETTES = {
  dark: {
    "--cancel-bg": "rgba(255, 255, 255, 0.3)",
    "--close-hover-bg": "hsl(0, 0%, 12%)",
    "--close-hover-border": "hsl(0, 0%, 25%)",
    "--error-bg": "hsl(358, 76%, 10%)",
    "--error-border": "hsl(357, 89%, 16%)",
    "--error-text": "hsl(358, 100%, 81%)",
    "--info-bg": "hsl(215, 100%, 6%)",
    "--info-border": "hsl(223, 43%, 17%)",
    "--info-text": "hsl(216, 87%, 65%)",
    "--success-bg": "hsl(150, 100%, 6%)",
    "--success-border": "hsl(147, 100%, 12%)",
    "--success-text": "hsl(150, 86%, 65%)",
    "--warning-bg": "hsl(64, 100%, 6%)",
    "--warning-border": "hsl(60, 100%, 9%)",
    "--warning-text": "hsl(46, 87%, 65%)",
  },
  light: {
    "--cancel-bg": "rgba(0, 0, 0, 0.08)",
    "--close-hover-bg": "hsl(0, 0%, 97.3%)",
    "--close-hover-border": "hsl(0, 0%, 90.9%)",
    "--error-bg": "hsl(359, 100%, 97%)",
    "--error-border": "hsl(359, 100%, 94%)",
    "--error-text": "hsl(360, 100%, 43.5%)",
    "--info-bg": "hsl(208, 100%, 97%)",
    "--info-border": "hsl(221, 91%, 93%)",
    "--info-text": "hsl(210, 92%, 43.5%)",
    "--success-bg": "hsl(143, 85%, 96%)",
    "--success-border": "hsl(145, 92%, 87%)",
    "--success-text": "hsl(140, 100%, 25.5%)",
    "--warning-bg": "hsl(49, 100%, 97%)",
    "--warning-border": "hsl(49, 91%, 84%)",
    "--warning-text": "hsl(31, 92%, 35.5%)",
  },
};

// Rich colors re-point the toast's own colors, and its close button's, not the
// action buttons'. The border color has its own property, apart from the
// `border` shorthand, as in sonner: a `--normal-border` that is not a color
// leaves no border, and rich colors do not bring it back. `!` keeps it ahead of
// the shorthand.
const RICH_COLORS: Record<string, string> = {
  error:
    "[--toast-bg:var(--error-bg)] [--toast-text:var(--error-text)] ![border-color:var(--error-border)] [&_[data-slot=toast-close]]:![border-color:var(--error-border)]",
  info: "[--toast-bg:var(--info-bg)] [--toast-text:var(--info-text)] ![border-color:var(--info-border)] [&_[data-slot=toast-close]]:![border-color:var(--info-border)]",
  success:
    "[--toast-bg:var(--success-bg)] [--toast-text:var(--success-text)] ![border-color:var(--success-border)] [&_[data-slot=toast-close]]:![border-color:var(--success-border)]",
  warning:
    "[--toast-bg:var(--warning-bg)] [--toast-text:var(--warning-text)] ![border-color:var(--warning-border)] [&_[data-slot=toast-close]]:![border-color:var(--warning-border)]",
};

// sonner's description colors, picked by the page's mode like the popover
// background they sit on, so they keep their contrast whatever `theme` says.
const DESCRIPTION_CLASS = "text-[#3f3f3f] dark:text-[#e8e8e8]";

// `invert` swaps a toast to the other palette than the Toaster's `theme`:
// sonner's black on a light theme and white on a dark one.
const INVERTED = {
  dark: "[--normal-bg:#fff] [--normal-border:hsl(0,0%,91%)] [--normal-text:hsl(0,0%,9%)]",
  light:
    "[--normal-bg:#000] [--normal-border:hsl(0,0%,20%)] [--normal-text:hsl(0,0%,99%)]",
};

const REGION_CLASS = cn(
  "toaster group group/toaster [font-family:ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,Segoe_UI,Roboto,Helvetica_Neue,Arial,Noto_Sans,sans-serif,Apple_Color_Emoji,Segoe_UI_Emoji,Segoe_UI_Symbol,Noto_Color_Emoji]",
  // Wider screens: a fixed-width column at the offset from the edge.
  "min-[601px]:w-[356px] min-[601px]:data-[align=start]:start-[var(--toaster-offset-left,var(--toaster-offset,32px))] min-[601px]:data-[align=end]:end-[var(--toaster-offset-right,var(--toaster-offset,32px))] min-[601px]:data-[side=bottom]:bottom-[var(--toaster-offset-bottom,var(--toaster-offset,32px))] min-[601px]:data-[side=top]:top-[var(--toaster-offset-top,var(--toaster-offset,32px))]",
  // Narrow screens: the full width, 16px from the edges.
  "max-[600px]:w-auto max-[600px]:[translate:none] max-[600px]:[inset-inline-start:var(--toaster-mobile-offset-left,var(--toaster-mobile-offset,16px))] max-[600px]:[inset-inline-end:var(--toaster-mobile-offset-right,var(--toaster-mobile-offset,16px))] max-[600px]:data-[side=bottom]:bottom-[var(--toaster-mobile-offset-bottom,var(--toaster-mobile-offset,16px))] max-[600px]:data-[side=top]:top-[var(--toaster-mobile-offset-top,var(--toaster-mobile-offset,16px))]",
);

/**
 * Toasts stack on top of each other: collapsed, the older ones peek out
 * behind the newest, and expanded they sit in a column. `--y` holds where a
 * toast rests, and starting and ending override it to slide in and out.
 */
const STACK_CLASS = cn(
  "absolute inset-x-0 [--gap:var(--toaster-gap,14px)] [--lift:-1] [--y:translateY(0)] [transform:var(--y)] [z-index:calc(var(--toast-count,1)-var(--toast-index,0))]",
  "group-data-[side=bottom]/toaster:bottom-0 group-data-[side=top]/toaster:top-0 group-data-[side=top]/toaster:[--lift:1]",
  "[&:not([data-expanded]):not([data-front])]:[--y:translateY(calc(var(--lift)*var(--gap)*var(--toast-index,0)))_scale(calc(1-var(--toast-index,0)*0.05))] [&:not([data-expanded]):not([data-front])]:h-[var(--toast-front-height,auto)] [&:not([data-expanded]):not([data-front])>*]:opacity-0",
  "data-[expanded]:[--y:translateY(calc(var(--lift)*(var(--toast-offset,0px)+var(--toast-index,0)*var(--gap))))] data-[expanded]:h-[var(--toast-height,auto)] data-[expanded]:after:absolute data-[expanded]:after:bottom-full data-[expanded]:after:left-0 data-[expanded]:after:h-[calc(var(--gap)+1px)] data-[expanded]:after:w-full data-[expanded]:after:content-['']",
  "data-[starting-style]:![--y:translateY(calc(var(--lift)*-100%))] data-[starting-style]:!opacity-0",
  "data-[ending-style]:![--y:translateY(calc(var(--lift)*-100%))] data-[ending-style]:!opacity-0 data-[ending-style]:data-[expanded]:![--y:translateY(calc(var(--lift)*(var(--toast-offset,0px)+var(--toast-index,0)*var(--gap))+var(--lift)*-100%))]",
  "data-[swiping]:[transform:var(--y)_translate(var(--toast-swipe-x,0px),var(--toast-swipe-y,0px))] data-[swiping]:transition-none",
  "[&>*]:[transition:opacity_.4s] [transition:transform_.4s,opacity_.4s,height_.4s,box-shadow_.2s] motion-reduce:!transition-none motion-reduce:[&>*]:!transition-none",
);

const TOAST_CLASS = cn(
  STACK_CLASS,
  "box-border flex items-center gap-1.5 rounded-[var(--border-radius)] [border:1px_solid_var(--normal-border)] bg-[color:var(--toast-bg,var(--normal-bg))] p-4 text-[13px] text-[color:var(--toast-text,var(--normal-text))] [box-shadow:0_4px_12px_rgba(0,0,0,.1)] outline-none [overflow-wrap:anywhere] focus-visible:[box-shadow:0_4px_12px_rgba(0,0,0,.1),0_0_0_2px_rgba(0,0,0,.2)]",
);

const BUTTON_CLASS =
  "ms-auto flex h-6 shrink-0 cursor-pointer items-center rounded-[4px] border-0 px-2 text-[12px] font-medium outline-none [transition:opacity_.4s,box-shadow_.2s] focus-visible:shadow-[0_0_0_2px_rgba(0,0,0,.4)]";

const ACTION_CLASS = cn(
  BUTTON_CLASS,
  "bg-[color:var(--normal-text)] text-[color:var(--normal-bg)]",
);

const CANCEL_CLASS = cn(
  BUTTON_CLASS,
  "bg-[color:var(--cancel-bg)] text-[color:var(--normal-text)]",
);

const CLOSE_CLASS =
  "absolute start-0 top-0 z-[1] flex size-5 cursor-pointer items-center justify-center rounded-full [border:1px_solid_var(--normal-border)] bg-[color:var(--toast-bg,var(--normal-bg))] p-0 text-[color:var(--toast-text,var(--normal-text))] outline-none [transform:translate(-35%,-35%)] [transition:opacity_.1s,background_.2s,border-color_.2s] hover:border-[color:var(--close-hover-border)] hover:bg-[color:var(--close-hover-bg)] focus-visible:[box-shadow:0_4px_12px_rgba(0,0,0,.1),0_0_0_2px_rgba(0,0,0,.2)] rtl:[transform:translate(35%,-35%)]";

const DARK_SCHEME = "(prefers-color-scheme: dark)";

function subscribeToScheme(onChange: () => void) {
  const query = window.matchMedia(DARK_SCHEME);
  query.addEventListener("change", onChange);
  return () => {
    query.removeEventListener("change", onChange);
  };
}

const noop = (): void => undefined;

function ignoreScheme(): () => void {
  return noop;
}

/** `"system"` follows the page's color scheme; the others stay as they are. */
function useResolvedTheme(theme: ToasterTheme): "dark" | "light" {
  const following = theme === "system";
  const systemIsDark = React.useSyncExternalStore(
    following ? subscribeToScheme : ignoreScheme,
    () => following && window.matchMedia(DARK_SCHEME).matches,
    () => false,
  );
  if (following) {
    return systemIsDark ? "dark" : "light";
  }
  return theme;
}

function placeOf(position: ToastPosition) {
  const [side, align] = position.split("-") as [
    "bottom" | "top",
    "center" | "left" | "right",
  ];
  return {
    align: ({ center: "center", left: "start", right: "end" } as const)[align],
    side,
  };
}

/**
 * Where a swipe dismisses a toast unless the `Toaster` says otherwise, as in
 * sonner: toward the edge it sits on, and toward the side it sits at. The side
 * follows the page: in a right-to-left page the end of the line is the left.
 */
function swipeToward(position: ToastPosition, rtl: boolean): SwipeDirection[] {
  const { align, side } = placeOf(position);
  if (align === "center") {
    return [side];
  }
  return [side, (align === "end") === rtl ? "left" : "right"];
}

/** `data` is what `toast()` put there: `ToastExtras`, or nothing. */
function extrasOf(data: unknown): ToastExtras {
  return typeof data === "object" && data !== null ? data : {};
}

/** What every toast of a region shares, from the `Toaster`'s props. */
type Look = {
  closeButton?: boolean;
  dir?: "auto" | "ltr" | "rtl";
  icons: ToasterIcons;
  invert?: boolean;
  position: ToastPosition;
  richColors?: boolean;
  swipeDirections?: SwipeDirection[];
  theme: "dark" | "light";
  toastOptions: ToastAppearance;
};

type Named = (name: keyof NonNullable<ToastAppearance["classNames"]>) => string;

type IconBoxProps = {
  className: string;
  icon: React.ReactNode;
  loader: string;
  loading: boolean;
  unstyled: boolean;
};

function IconBox({ className, icon, loader, loading, unstyled }: IconBoxProps) {
  return (
    <div
      className={cn(
        !unstyled &&
          "relative -ms-[3px] me-1 flex size-4 shrink-0 items-center justify-start [&_svg]:-ms-px",
        className,
      )}
    >
      {loading ? (
        <div
          className={cn(
            "absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2",
            loader,
          )}
        >
          {icon}
        </div>
      ) : (
        icon
      )}
    </div>
  );
}

/** What a toast resolves from its own options and the `Toaster`'s, once for its parts. */
type View = {
  extras: ToastExtras;
  invert: boolean;
  richColors: boolean;
  slot: Named;
  toastOptions: ToastAppearance;
  type: ToastData<React.ReactNode>["type"];
  unstyled: boolean;
};

type PartProps = {
  toast: ToastData<React.ReactNode>;
  view: View;
};

function viewOf(look: Look, toast: ToastData<React.ReactNode>): View {
  const { invert, richColors, toastOptions } = look;
  const extras = extrasOf(toast.data);
  return {
    extras,
    invert: extras.invert ?? invert ?? false,
    richColors: extras.richColors ?? richColors ?? false,
    slot: (name) =>
      cn(toastOptions.classNames?.[name], extras.classNames?.[name]),
    toastOptions,
    type: toast.type,
    unstyled: extras.unstyled ?? toastOptions.unstyled ?? false,
  };
}

/** Stops a press from reaching ui-sdk's close, which ignores `dismissible`. */
function keepOpen(event: React.MouseEvent): void {
  event.preventDefault();
}

/**
 * The cancel button runs `cancel.onClick` and closes the toast. ui-sdk reports
 * that close as a press of the close button, which `onDismiss` hears of; in
 * sonner the cancel button never did, so `closeAs` says nobody closed it, once
 * `onClick` has returned: a throw leaves the toast open with no kind recorded.
 * A toast that is not dismissible keeps its cancel button inert, as in sonner.
 */
function Buttons({ toast, view }: PartProps) {
  const { extras, slot, toastOptions, unstyled } = view;
  const { action, cancel, dismissible, id } = toast;
  const inert = dismissible === false;
  return (
    <>
      {extras.cancelNode ??
        (cancel ? (
          <ToastClose
            action={
              inert
                ? undefined
                : (event, details) => {
                    cancel.onCancel?.(event, details);
                    closeAs(id, "none");
                  }
            }
            className={cn(!unstyled && CANCEL_CLASS, slot("cancelButton"))}
            onClickCapture={inert ? keepOpen : undefined}
            style={extras.cancelButtonStyle ?? toastOptions.cancelButtonStyle}
          >
            {cancel.label}
          </ToastClose>
        ) : null)}
      {extras.actionNode ??
        (action ? (
          <ToastAction
            className={cn(!unstyled && ACTION_CLASS, slot("actionButton"))}
            style={extras.actionButtonStyle ?? toastOptions.actionButtonStyle}
          />
        ) : null)}
    </>
  );
}

/** Closes a toast the way a swipe does: a person did it, so `onDismiss` hears of it. */
function dismissBySwipe(id: string): void {
  closeAs(id, "user");
  dismissEverywhere(id);
}

/**
 * Takes the press over from ui-sdk's own swipe, and starts ours on a press that
 * may swipe. Without `swipeDirections`, the page's direction at the press says
 * which side the toast sits at.
 */
function swipeHandlerFor(
  { position, swipeDirections }: Look,
  { dismissible, id }: ToastData<React.ReactNode>,
): (event: React.PointerEvent<HTMLElement>) => void {
  return (event) => {
    event.stopPropagation();
    if (
      event.button !== 0 ||
      dismissible === false ||
      !startsSwipe(event.nativeEvent)
    ) {
      return;
    }
    const element = event.currentTarget;
    startSwipe({
      directions:
        swipeDirections ??
        swipeToward(position, getComputedStyle(element).direction === "rtl"),
      element,
      onSwipe: () => {
        dismissBySwipe(id);
      },
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
    });
  };
}

type LookedView = { look: Look; view: View };

/** The icon a toast shows: its own `icon`, or the one for its type. */
function iconOf({ icons }: Look, { extras, type }: View): React.ReactNode {
  if (extras.icon !== undefined) {
    return extras.icon;
  }
  return type !== "default" && icons[type];
}

/** The X button. As in sonner, a click does nothing when `dismissible` is false. */
function CloseButton({
  look,
  toast,
  view,
}: LookedView & Pick<PartProps, "toast">) {
  const { extras, slot, toastOptions, type, unstyled } = view;
  const shown =
    extras.closeButton ?? toastOptions.closeButton ?? look.closeButton;
  if (!shown || type === "loading") {
    return null;
  }
  return (
    <ToastClose
      aria-label="Close toast"
      className={cn(!unstyled && CLOSE_CLASS, slot("closeButton"))}
      onClickCapture={toast.dismissible === false ? keepOpen : undefined}
    >
      {look.icons.close}
    </ToastClose>
  );
}

function ToastText({ view }: Pick<LookedView, "view">) {
  const { extras, invert, richColors, slot, toastOptions, unstyled } = view;
  return (
    <div
      className={cn(
        !unstyled && "flex min-w-0 flex-1 flex-col gap-0.5",
        slot("content"),
      )}
    >
      <ToastTitle
        className={cn(!unstyled && "font-medium leading-normal", slot("title"))}
      />
      <ToastDescription
        className={cn(
          !unstyled && [
            "font-normal leading-[1.4]",
            richColors || invert ? "text-inherit" : DESCRIPTION_CLASS,
          ],
          toastOptions.descriptionClassName,
          extras.descriptionClassName,
          slot("description"),
        )}
      />
    </div>
  );
}

function ToastBody({ look, toast, view }: PartProps & { look: Look }) {
  const { extras, slot, type, unstyled } = view;
  const icon = iconOf(look, view);

  return (
    <>
      <CloseButton look={look} toast={toast} view={view} />
      {icon ? (
        <IconBox
          className={slot("icon")}
          icon={icon}
          loader={slot("loader")}
          loading={type === "loading" && extras.icon === undefined}
          unstyled={unstyled}
        />
      ) : null}
      <ToastText view={view} />
      <Buttons toast={toast} view={view} />
    </>
  );
}

type ToastViewProps = {
  look: Look;
  toast: ToastData<React.ReactNode>;
};

function ToastView({ look, toast }: ToastViewProps) {
  const { dir, theme } = look;
  const view = viewOf(look, toast);
  const { extras, invert, richColors, slot, toastOptions, type, unstyled } =
    view;
  const classNames = [
    toastOptions.className,
    extras.className,
    slot("toast"),
    slot(type),
  ];
  const style = { ...toastOptions.style, ...extras.style };
  const onPointerDownCapture = swipeHandlerFor(look, toast);

  if (extras.custom) {
    return (
      <Toast
        className={cn(STACK_CLASS, classNames)}
        onPointerDownCapture={onPointerDownCapture}
        style={style}
      >
        <ToastTitle />
      </Toast>
    );
  }

  const direction = dir === "ltr" || dir === "rtl" ? dir : null;
  const body = <ToastBody look={look} toast={toast} view={view} />;

  return (
    <Toast
      className={cn(
        unstyled ? STACK_CLASS : TOAST_CLASS,
        !unstyled && direction && "block",
        !unstyled && richColors && RICH_COLORS[type],
        !unstyled && invert && INVERTED[theme],
        classNames,
      )}
      data-invert={invert ? "true" : undefined}
      onPointerDownCapture={onPointerDownCapture}
      style={style}
    >
      {direction ? (
        <div
          className={cn(!unstyled && "flex w-full items-center gap-1.5")}
          dir={direction}
        >
          {body}
        </div>
      ) : (
        body
      )}
    </Toast>
  );
}

type RegionProps = Omit<ToasterProps, "duration" | "pauseWhenPageIsHidden"> & {
  /** The queue of a region for toasts with a position of their own. */
  placed?: PlacedQueue["queue"];
};

function PositionedRegion({
  className,
  closeButton,
  containerAriaLabel = "Notifications",
  dir,
  expand,
  gap,
  hotkey = ["altKey", "KeyT"],
  icons,
  invert,
  loadingIcon,
  mobileOffset,
  offset,
  placed,
  position = "bottom-right",
  richColors,
  style,
  swipeDirections,
  theme = "light",
  toastOptions = {},
  visibleToasts = 3,
  ...props
}: RegionProps) {
  const resolvedTheme = useResolvedTheme(theme);
  const { align, side } = placeOf(position);
  const look: Look = {
    closeButton,
    dir,
    icons: resolveLabels(
      {
        ...DEFAULT_ICONS,
        ...(loadingIcon === undefined ? {} : { loading: loadingIcon }),
      },
      icons,
    ),
    invert,
    position,
    richColors,
    swipeDirections,
    theme: resolvedTheme,
    toastOptions,
  };

  return (
    <ToastRegion
      align={align}
      aria-label={
        placed ? `${containerAriaLabel} (${position})` : containerAriaLabel
      }
      className={cn(REGION_CLASS, className)}
      expanded={expand}
      maxVisible={visibleToasts}
      shortcut={toShortcut(hotkey)}
      side={side}
      style={{
        ...BASE_VARIABLES,
        ...PALETTES[resolvedTheme],
        ...(gap === undefined ? {} : { "--toaster-gap": `${gap}px` }),
        ...offsetVariables("offset", offset),
        ...offsetVariables("mobile-offset", mobileOffset),
        ...style,
      }}
      toaster={placed}
      {...props}
    >
      {(toast) => <ToastView look={look} toast={toast} />}
    </ToastRegion>
  );
}

const ToasterRegion = /* @__PURE__ */ named(
  "ToasterRegion",
  ({
    pauseWhenPageIsHidden = false,
    ...props
  }: Omit<ToasterProps, "duration">) => {
    const positioned = React.useSyncExternalStore(
      subscribeToPlacedQueues,
      placedQueues,
      placedQueues,
    );
    useCloseWhileHidden(!pauseWhenPageIsHidden);

    return (
      <>
        <PositionedRegion {...props} />
        {positioned.map(({ position, queue }) => (
          <PositionedRegion
            key={position}
            {...props}
            placed={queue}
            position={position}
          />
        ))}
      </>
    );
  },
);

export {
  type ToasterIcons,
  type ToasterProps,
  ToasterRegion,
  type ToasterTheme,
};
