/**
 * Picks the sketch a component's share card draws. The renderer cannot draw
 * the real components (it reads inline flexbox styles and ignores
 * `className`), so the card draws one of twelve generic shapes instead.
 *
 * The choice is rule-based on data the registry already has: a keyword in the
 * component slug wins, then a category that names one shape. No component is
 * mapped by hand. A component that matches neither gets no sketch, and its
 * card stays the text card with the background V: a vague sketch is worse
 * than none.
 */

export const OG_SKETCH_KINDS = [
  "badge",
  "button",
  "card",
  "chart",
  "chat",
  "dialog",
  "input",
  "map",
  "nav",
  "table",
  "text",
  "timeline",
] as const;

export type OgSketchKind = (typeof OG_SKETCH_KINDS)[number];

/**
 * Slug rules, first match wins: the order settles overlaps. A rule names
 * whole hyphen-separated words of the slug (`map` matches `route-map`, never
 * `sitemap`), or a run of them (`hover-card`). A `^` prefix pins the words to
 * the start of the slug and a `$` suffix to its end. A rule without a kind keeps the text card: a
 * progress bar has no sketch, and its slug would otherwise read as a nav bar.
 */
const SLUG_RULES: readonly (readonly [
  OgSketchKind | undefined,
  readonly string[],
])[] = [
  ["timeline", ["gantt"]],
  [
    "chart",
    [
      "chart",
      "graph",
      "gauge",
      "heatmap",
      "heat-map",
      "sparkline",
      "meter",
      "treemap",
      "metric",
      "stat-card",
      "threshold",
      "ticker",
      "usage",
      "order-book",
    ],
  ],
  ["map", ["map", "globe"]],
  ["timeline", ["timeline", "stepper", "step-by-step", "tour", "curriculum"]],
  [
    "dialog",
    [
      "dialog",
      "sheet",
      "drawer",
      "popover",
      "tooltip",
      "hover-card",
      "toast",
      "context-menu",
      "dropdown-menu",
      "^command$",
    ],
  ],
  ["nav", ["contents"]],
  [
    "table",
    [
      "table",
      "matrix",
      "list",
      "checklist",
      "watchlist",
      "board",
      "log",
      "feed",
      "inspector",
      "transaction",
      "tree",
    ],
  ],
  [
    "input",
    [
      "input",
      "field",
      "fieldset",
      "select",
      "selector",
      "search",
      "picker",
      "calendar",
      "otp",
      "textarea",
      "combobox",
      "slider",
      "upload",
      "form",
      "tags",
      "filter",
      "filters",
    ],
  ],
  [undefined, ["progress-bar"]],
  [
    "nav",
    [
      "nav",
      "navbar",
      "navigation",
      "bar",
      "toolbar",
      "dock",
      "tabs",
      "breadcrumb",
      "breadcrumbs",
      "sidebar",
      "rail",
      "menubar",
      "shell",
      "frame",
      "pagination",
      "switcher",
      "site-main",
    ],
  ],
  [
    "button",
    ["button", "toggle", "switch", "checkbox", "radio", "segmented", "copy"],
  ],
  [
    "badge",
    [
      "badge",
      "pill",
      "tag",
      "chip",
      "kbd",
      "label",
      "indicator",
      "avatar",
      "status",
      "pulse",
    ],
  ],
  [
    "chat",
    [
      "chat",
      "message",
      "prompt",
      "conversation",
      "thread",
      "bubble",
      "reasoning",
      "thinking",
      "citation",
      "tool-call",
    ],
  ],
  [
    "text",
    [
      "text",
      "typography",
      "heading",
      "prose",
      "quote",
      "typewriter",
      "display",
      "mdx",
      "^code",
      "terminal",
    ],
  ],
  ["card", ["card", "cards", "flashcard", "panel", "tile", "grid$", "bento"]],
];

/**
 * Whether a slug holds a rule's words, whole.
 *
 * @param slug - the component slug, e.g. "heat-map-overlay"
 * @param words - one word or a hyphenated run, with an optional `^` or `$`
 * @returns true when the slug holds them between hyphens
 */
function hasWords(slug: string, words: string): boolean {
  const padded = `-${slug}-`;
  const needle = `-${words.replaceAll(/^\^|\$$/gu, "")}-`;
  if (words.startsWith("^") && words.endsWith("$")) return padded === needle;
  if (words.startsWith("^")) return padded.startsWith(needle);
  if (words.endsWith("$")) return padded.endsWith(needle);
  return padded.includes(needle);
}

/**
 * The one category that names a shape on its own: every AI part reads as a
 * conversation. Each other category mixes shapes (the data category holds
 * charts, badges and timers), so a slug keyword decides there.
 */
const CATEGORY_KINDS: Readonly<Record<string, OgSketchKind>> = { ai: "chat" };

/**
 * The sketch for a component.
 *
 * @param component - the registry slug and category
 * @returns the sketch kind, or `undefined` when nothing matches well
 * @example
 * getOgSketchKind({ category: "data", name: "data-table" }); // "table"
 */
export function getOgSketchKind(component: {
  readonly category?: string;
  readonly name: string;
}): OgSketchKind | undefined {
  const rule = SLUG_RULES.find(([, words]) =>
    words.some((word) => hasWords(component.name, word)),
  );
  if (rule) return rule[0];
  const { category } = component;
  return category && Object.hasOwn(CATEGORY_KINDS, category)
    ? CATEGORY_KINDS[category]
    : undefined;
}
