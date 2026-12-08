export const EFFECT_BUTTON_FACE =
  "inline-flex items-center justify-center [:where(&)]:overflow-hidden rounded-md px-4 py-2 text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50";

export const EFFECT_BUTTON_SHEEN =
  "pointer-events-none absolute inset-0 -translate-x-full animate-shimmer motion-reduce:animate-none";

/** Extend the clipping frame over the button's own padding and border. */
export function attachEffectButtonClip(frame: HTMLSpanElement | null) {
  const button = frame?.parentElement;
  if (!frame || !button || typeof ResizeObserver === "undefined") return;

  const sync = () => {
    const style = getComputedStyle(button);
    frame.style.margin = ["top", "right", "bottom", "left"]
      .map(
        (side) =>
          `calc(0px - ${style.getPropertyValue(`padding-${side}`)} - ${style.getPropertyValue(`border-${side}-width`)})`,
      )
      .join(" ");
  };
  sync();
  const observer = new ResizeObserver(sync);
  observer.observe(button);
  return () => {
    observer.disconnect();
  };
}
