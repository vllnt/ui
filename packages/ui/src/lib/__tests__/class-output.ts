/**
 * Every `class` attribute under `container`, in document order, each led by
 * its tag name. A test pins this list to prove that a change to how a component
 * joins its classes leaves the rendered classes as they were.
 *
 * @param container - The element a test rendered into.
 * @returns One `"<tag> <classes>"` line per element that has a class.
 */
export function classOutput(container: HTMLElement): string[] {
  return Array.from(
    container.querySelectorAll("[class]"),
    (element) =>
      `${element.tagName.toLowerCase()} ${element.getAttribute("class")}`,
  );
}
