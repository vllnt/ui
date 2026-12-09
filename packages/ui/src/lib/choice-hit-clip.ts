const choiceClip = "--ui-choice-hit-clip";
const wrappedAction = ":scope:is(div, span) > .ui-hit-area:only-child";

function adjacentActions(choice: HTMLElement) {
  const wrapper = choice.parentElement;
  return [wrapper?.previousElementSibling, wrapper?.nextElementSibling]
    .map((sibling) =>
      sibling?.matches(".ui-hit-area")
        ? sibling
        : sibling?.querySelector(wrappedAction),
    )
    .filter((action) => action !== null && action !== undefined);
}

function extensionClip(choice: HTMLElement) {
  const actions = adjacentActions(choice);
  if (actions.length === 0) return "";
  const face = choice.getBoundingClientRect();
  const extension = getComputedStyle(choice, "::before");
  const dx = (Number.parseFloat(extension.width) - face.width) / 2;
  const dy = (Number.parseFloat(extension.height) - face.height) / 2;
  if (!Number.isFinite(dx)) return "";
  let left = 0;
  let right = 0;
  actions.forEach((action) => {
    const box = action.getBoundingClientRect();
    const crossesTarget =
      box.width > 0 &&
      box.height > 0 &&
      box.top < face.bottom + dy &&
      box.bottom > face.top - dy;
    if (crossesTarget && box.right <= face.left) {
      left = Math.max(left, box.right - face.left + dx);
    } else if (crossesTarget && box.left >= face.right) {
      right = Math.max(right, face.right + dx - box.left);
    }
  });
  return left || right ? `inset(0 ${right}px 0 ${left}px)` : "";
}

function observeLayout(choice: HTMLElement, row: Element, sync: VoidFunction) {
  const resize = new ResizeObserver(sync);
  const observe = () => {
    resize.disconnect();
    const elements = [row, ...row.children, ...adjacentActions(choice)];
    elements.forEach((element) => {
      resize.observe(element);
    });
    sync();
  };
  const mutations = new MutationObserver((records) => {
    (records.some(({ type }) => type === "childList") ? observe : sync)();
  });
  mutations.observe(row, {
    attributeFilter: ["class", "style"],
    attributes: true,
    childList: true,
    subtree: true,
  });
  mutations.observe(choice.ownerDocument.documentElement, {
    attributeFilter: ["data-input"],
    attributes: true,
  });
  observe();
  return () => {
    mutations.disconnect();
    resize.disconnect();
    choice.style.removeProperty(choiceClip);
  };
}

/** Clip the extension in an isolated wrapper where an action face overlaps it. */
function attachChoiceHitClip(choice: HTMLElement | null) {
  const wrapper = choice?.parentElement;
  if (!choice || !wrapper?.matches("div, span")) return;
  const row = wrapper.parentElement;
  if (!row || typeof ResizeObserver === "undefined") return;
  if (getComputedStyle(wrapper).isolation !== "isolate") return;
  return observeLayout(choice, row, () => {
    const clip = extensionClip(choice);
    if (choice.style.getPropertyValue(choiceClip) !== clip)
      choice.style.setProperty(choiceClip, clip);
  });
}

export function withChoiceHitClip<T extends HTMLElement>(
  setControl: React.RefCallback<T>,
) {
  return (choice: null | T) => {
    const detachControl = setControl(choice);
    const detachClip = attachChoiceHitClip(choice);
    return () => {
      [detachClip, detachControl].forEach((detach) => detach?.());
    };
  };
}
