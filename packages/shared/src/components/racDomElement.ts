import { createElement, type JSX, type ReactElement } from "react";

/**
 * The DOM element of a RAC-shaped component (ADR-335 §3.5), as RAC's own `dom.<tag>` draws it: the
 * custom `render` function the caller gave (`useRenderProps` returns it bound to the render-prop
 * values — RAC `DOMRenderProps`), else the element itself. RAC does not export `dom`, so this is the
 * same two lines (`react-aria-components` `utils.mjs` `DOMElement`). The props are the element's
 * attributes with `data-*` · `ref` (typed loosely — the components spread their DOM props here).
 */
export function racDomElement<E extends keyof JSX.IntrinsicElements>(
  tag: E,
  props: Record<string, unknown>,
  // (`useRenderProps` returns it bound to the values already — RAC calls it with `undefined` second.)
  render:
    | ((props: JSX.IntrinsicElements[E], values: never) => ReactElement)
    | undefined,
): ReactElement {
  return render
    ? render(props as JSX.IntrinsicElements[E], undefined as never)
    : createElement(tag, props);
}
