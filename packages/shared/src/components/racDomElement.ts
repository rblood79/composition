import {
  createElement,
  type HTMLAttributes,
  type JSX,
  type ReactElement,
} from "react";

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

/**
 * The DOM attributes a RAC-shaped component passes through: the element's attributes without the
 * ones RAC's render props own (`className` · `style` · `children`) and `slot` (`SlotProps`), less
 * the component's own `Omit` names (`Extra`).
 */
export type RacDomAttributes<
  E extends Element = HTMLElement,
  Extra extends string = never,
> = Omit<
  HTMLAttributes<E>,
  "className" | "style" | "children" | "slot" | Extra
>;

/** `own` before an authored class list, once — a placed one's authored list may start with it. */
export function withOwnClass(
  own: string,
  className: string | undefined,
): string | undefined {
  if (className === undefined) return undefined;
  return className.split(" ").includes(own) ? className : `${own} ${className}`;
}

/**
 * Drops a component's own (non-DOM) props from its rest props in place — `rest` is the component's
 * own copy (the destructuring's), so nothing the caller passed changes.
 */
export function dropOwnProps(rest: object, names: readonly string[]): void {
  for (const name of names) delete (rest as Record<string, unknown>)[name];
}
