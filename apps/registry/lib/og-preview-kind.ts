/**
 * Picks the mini-preview a component's share card draws. Satori cannot render
 * the real components (it reads inline flexbox styles and ignores
 * `className`), so the card draws one of 13 generic shapes instead.
 *
 * The choice is rule-based on data the registry already has: a keyword in the
 * component slug wins, then the component category decides. No component is
 * mapped by hand.
 */

export const OG_PREVIEW_KINDS = [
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
  "tile",
  "timeline",
] as const;

export type OgPreviewKind = (typeof OG_PREVIEW_KINDS)[number];

/** Slug keywords, first match wins: the order settles overlaps. */
const SLUG_RULES: readonly (readonly [RegExp, OgPreviewKind])[] = [
  [
    /chart|-graph|gauge|heat-?map|sparkline|meter|treemap|metric|stat-card|threshold|ticker|progress(?!ive)|usage|order-book/u,
    "chart",
  ],
  [/map|globe/u, "map"],
  [/timeline|gantt|stepper|step-by-step|tour|curriculum/u, "timeline"],
  [
    /dialog|sheet|drawer|popover|tooltip|hover-card|toast|context-menu|dropdown-menu|^command$/u,
    "dialog",
  ],
  [
    /table|matrix|list|board|-log$|feed|watchlist|inspector|transaction|tree/u,
    "table",
  ],
  [
    /nav|-bar$|^bar$|dock|tabs|breadcrumb|sidebar|rail|menubar|shell|frame|pagination|switcher|site-main/u,
    "nav",
  ],
  [/button|toggle|switch|checkbox|radio|segmented|copy/u, "button"],
  [
    /input|field|select(?!ion)|search|picker|calendar|otp|textarea|combobox|slider|upload|color|form|tags|filter/u,
    "input",
  ],
  [/badge|pill|tag|chip|kbd|label|indicator|avatar|status|pulse/u, "badge"],
  [
    /chat|message|prompt|conversation|thread|bubble|reasoning|thinking|citation/u,
    "chat",
  ],
  [
    /text|typography|heading|prose|quote|typewriter|display|mdx|code|terminal/u,
    "text",
  ],
  [/card|panel|tile|grid|bento/u, "card"],
];

/** The shape for a category when no slug keyword matched. */
const CATEGORY_KINDS: Readonly<Record<string, OgPreviewKind>> = {
  ai: "chat",
  billing: "card",
  content: "card",
  data: "table",
  "data-display": "chart",
  educational: "card",
  form: "input",
  learning: "card",
  navigation: "nav",
  overlay: "dialog",
};

/**
 * The mini-preview for a component.
 *
 * @param component - the registry slug and category
 * @returns the preview kind; `tile` when neither the slug nor the category maps
 */
export function getOgPreviewKind(component: {
  readonly category?: string;
  readonly name: string;
}): OgPreviewKind {
  const rule = SLUG_RULES.find(([pattern]) => pattern.test(component.name));
  if (rule) return rule[1];
  return (component.category && CATEGORY_KINDS[component.category]) ?? "tile";
}
