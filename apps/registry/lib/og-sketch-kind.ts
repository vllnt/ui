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

/** Slug keywords, first match wins: the order settles overlaps. */
const SLUG_RULES: readonly (readonly [RegExp, OgSketchKind])[] = [
  [
    /chart|-graph|gauge|heat-?map|sparkline|meter|treemap|metric|stat-card|threshold|ticker|usage|order-book/u,
    "chart",
  ],
  [/map|globe/u, "map"],
  [/timeline|gantt|stepper|step-by-step|tour|curriculum/u, "timeline"],
  [
    /dialog|sheet|drawer|popover|tooltip|hover-card|toast|context-menu|dropdown-menu|^command$/u,
    "dialog",
  ],
  [
    /table(?!-of)|matrix|list|(?:^|-)board|-log$|feed|watchlist|inspector|transaction|tree/u,
    "table",
  ],
  [
    /input|field|select(?!ion)|search|picker|calendar|otp|textarea|combobox|slider|upload|color|form|tags|filter/u,
    "input",
  ],
  [
    /nav|(?<!progress)-bar$|^bar$|toolbar|dock|tabs|breadcrumb|contents|sidebar|rail|menubar|shell|frame|pagination|switcher|site-main/u,
    "nav",
  ],
  [/button|toggle|switch|checkbox|radio|segmented|copy/u, "button"],
  [/badge|pill|tag|chip|kbd|label|indicator|avatar|status|pulse/u, "badge"],
  [
    /chat|message|prompt|conversation|thread|bubble|reasoning|thinking|citation|tool-call/u,
    "chat",
  ],
  [
    /(?:^|-)text(?:-|$)|typography|heading|prose|quote|typewriter|display|mdx|^code|terminal/u,
    "text",
  ],
  [/card|panel|tile|(?:^|-)grid$|bento/u, "card"],
];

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
  const rule = SLUG_RULES.find(([pattern]) => pattern.test(component.name));
  if (rule) return rule[1];
  const { category } = component;
  return category && Object.hasOwn(CATEGORY_KINDS, category)
    ? CATEGORY_KINDS[category]
    : undefined;
}
