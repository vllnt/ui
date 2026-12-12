/** Heading typography shared by web renderers. The scale falls back to the semantic level. */
export const headingSize = {
  1: "text-[length:var(--font-size-h1)] leading-[var(--line-height-h1)]",
  2: "text-[length:var(--font-size-h2)] leading-[var(--line-height-h2)]",
  3: "text-[length:var(--font-size-h3)] leading-[var(--line-height-h3)]",
  4: "text-[length:var(--font-size-h4)] leading-[var(--line-height-h4)]",
  5: "text-[length:var(--font-size-h5)] leading-[var(--line-height-h5)]",
  6: "text-[length:var(--font-size-h6)] leading-[var(--line-height-h6)]",
} as const;

export const headingBase =
  "font-[family-name:var(--font-display)] [font-weight:var(--font-weight-heading)] text-balance tracking-tight text-foreground";
