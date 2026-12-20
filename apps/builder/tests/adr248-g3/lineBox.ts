/** The box a Canvas ↔ DOM rect harness compares for an element.
 *  An inline element's rect is its font's content area (14px text: 16 high); the box it takes in
 *  the layout — and the Canvas box — is its line box (18). Same place, so the line box is compared. */
export function lineBoxOf(element: Element) {
  const rect = element.getBoundingClientRect();
  const style = getComputedStyle(element);
  const line = parseFloat(style.lineHeight);
  const fragment = element.getClientRects()[0];
  if (style.display !== "inline" || !(element instanceof HTMLSpanElement))
    return rect;
  if (!Number.isFinite(line) || !fragment) return rect;
  const extra = line - fragment.height;
  return {
    x: rect.x,
    y: rect.y - extra / 2,
    width: rect.width,
    height: rect.height + extra,
  };
}
