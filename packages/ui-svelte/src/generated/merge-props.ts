// Generated from the webRender definitions. Run pnpm renderers generate svelte.
type Props = Record<string, unknown>;
type Handler = (...args: unknown[]) => void;

function isHandler(value: unknown): value is Handler {
  return typeof value === "function";
}

/** The parts of a style string between its `;`, leaving alone a `;` inside quotes or parentheses, as in `url("data:image/png;base64,…")`. */
function split(style: string) {
  const parts: string[] = [];
  let start = 0;
  let depth = 0;
  let quote = "";
  for (let index = 0; index < style.length; index++) {
    const char = style[index];
    if (quote) {
      if (char === "\\") index++;
      else if (char === quote) quote = "";
    } else if (char === '"' || char === "'") quote = char;
    else if (char === "(") depth++;
    else if (char === ")" && depth > 0) depth--;
    else if (char === ";" && depth === 0) {
      parts.push(style.slice(start, index));
      start = index + 1;
    }
  }
  parts.push(style.slice(start));
  return parts;
}

/** The declarations of a style string, a later one replacing an earlier one of the same property. */
function declarations(style: unknown) {
  const merged = new Map<string, string>();
  for (const declaration of typeof style === "string" ? split(style) : []) {
    const colon = declaration.indexOf(":");
    if (colon > 0) merged.set(declaration.slice(0, colon).trim(), declaration.slice(colon + 1).trim());
  }
  return merged;
}

/**
 * Merge a button's root props into the props of the element a `child` snippet renders, the way the React
 * renderer's slot does. The child wins attributes, classes read button then child, styles merge with the
 * child's declarations winning, and a handler on both runs the child's first.
 *
 * @example
 * ```svelte
 * <Button asChild>
 *   {#snippet child({ props })}<a {...mergeProps(props, { href: "/docs", class: "mine" })}>Docs</a>{/snippet}
 * </Button>
 * ```
 *
 * @param root - The `props` the Button hands to its `child` snippet.
 * @param child - The props the element sets itself.
 * @returns The props to spread on the element.
 */
export function mergeProps(root: Props, child: Props): Props {
  const merged: Props = { ...root, ...child };
  const classes = [root.class, child.class].filter(Boolean);
  if (classes.length > 1) merged.class = classes;
  else if (classes.length === 1) merged.class = classes[0];
  else delete merged.class;
  if (root.style !== undefined || child.style !== undefined) {
    const style = new Map([...declarations(root.style), ...declarations(child.style)]);
    merged.style = [...style].map(([property, value]) => `${property}: ${value}`).join("; ");
  }
  for (const [key, own] of Object.entries(root)) {
    const next = child[key];
    if (key.startsWith("on") && isHandler(own) && isHandler(next)) {
      merged[key] = (...args: unknown[]) => {
        next(...args);
        own(...args);
      };
    }
  }
  return merged;
}
