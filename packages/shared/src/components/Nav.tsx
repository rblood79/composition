/**
 * ADR-335 Phase 1 — Nav as a RAC-shaped component (설치본 RAC `Breadcrumbs` · S2 `SideNav` 의 모양 —
 * breakdown §3): a public `Props` type, `NavContext` read with `useContextProps`, and
 * `useRenderProps` for the default class · render props. A Nav has no state and no interaction of
 * its own (a `nav` landmark — the Links inside are RAC Links), so there is no state hook and no
 * behavior hook (breakdown §5).
 *
 * DOM: `nav.react-aria-Nav` — its name is the `aria-label` it is given (HTML · S2 have no label
 * prop), else a localized default (`useNav`). The route it marks (S2 SideNav's `selectedRoute`) goes to the Links below it by
 * `NavRouteContext`: a Link whose `href` is that route is current (RAC `aria-current` →
 * `data-current`). `null` = the shown page's route, as a SideNav — the catalog runtime's Link reads
 * it (`navRoute.components.tsx`).
 */
import {
  createContext,
  createElement,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
} from "react";
import type { ComponentSize } from "../types";
import {
  useContextProps,
  type ContextValue,
  type SlotProps,
} from "react-aria-components/slots";
import {
  useRenderProps,
  type RenderProps,
} from "react-aria-components/useRenderProps";
import { useCatalogLocalized } from "../catalog/runtime/localizedStrings";

// (ADR-335 Decision 8 — the Code view imports the Links a Nav origin places from this file, S2
//  `exports/<Component>.ts` style — `codeViewFileExports`.)
export { Link } from "./Link";
import { NavRouteContext, NavSizeContext } from "./navRouteContext";
import { racDomElement } from "./racDomElement";
export { NavRouteContext, NavSizeContext };

type DomAttributes = Omit<
  HTMLAttributes<HTMLElement>,
  "className" | "style" | "children" | "slot"
>;

export interface NavRenderProps {
  /** The route the Nav marks (`null` — the shown page's route). */
  selectedRoute: string | null;
}

export interface NavProps
  extends RenderProps<NavRenderProps, "nav">, SlotProps, DomAttributes {
  /** The route whose Link is current. Unset: the shown page's route, as a SideNav. */
  selectedRoute?: string | null;
  /** The Nav's size (`data-size`) — the Links below it take it unless they set their own. */
  size?: ComponentSize;
  ref?: Ref<HTMLElement>;
  [data: `data-${string}`]: string | undefined;
}

export const NavContext =
  createContext<ContextValue<NavProps, HTMLElement>>(null);

/** The landmark's name when none is given — in the site's language (S2 intl style). */
const NAV_NAME: Readonly<Record<string, string>> = {
  en: "Navigation",
  ko: "내비게이션",
};

/**
 * The Nav's landmark attributes: its own name (`aria-label` · `aria-labelledby`), or the localized
 * default — a page with several Navs needs a name to tell them apart.
 */
export function useNav(
  props: Pick<NavProps, "aria-label" | "aria-labelledby">,
): {
  "aria-label"?: string;
} {
  const fallback = useCatalogLocalized(NAV_NAME);
  return props["aria-label"] || props["aria-labelledby"]
    ? {}
    : { "aria-label": fallback };
}

export function Nav(input: NavProps): ReactNode {
  const [props, ref] = useContextProps(input, input.ref ?? null, NavContext);
  const {
    selectedRoute,
    size,
    className,
    style,
    children,
    render,
    ref: _ref,
    ...rest
  } = props;
  const route = selectedRoute || null;
  const navProps = useNav(rest);
  const renderProps = useRenderProps({
    className,
    style,
    children,
    defaultClassName: "react-aria-Nav",
    values: { selectedRoute: route },
    render,
  });
  return racDomElement(
    "nav",
    {
      ...rest,
      ...navProps,
      // (Its own size when given — in a placed Nav the catalog runtime writes `data-size`.)
      ...(size ? { "data-size": size } : {}),
      className: renderProps.className,
      style: renderProps.style,
      "data-rac": "",
      ref,
      children: createElement(
        NavRouteContext.Provider,
        { value: route },
        createElement(
          NavSizeContext.Provider,
          { value: size },
          renderProps.children,
        ),
      ),
    },
    renderProps.render,
  );
}
