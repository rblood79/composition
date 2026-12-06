import { forwardRef, useContext } from "react";
import type { LinkProps } from "react-aria-components/Link";
import { LinkPrimitive as Link } from "../../components/LinkPrimitive";
import { NavRouteContext } from "../../components/navRouteContext";
import { CatalogCurrentRouteContext } from "./sideNavRoute";

/**
 * A catalog Link: the shared Link primitive, `aria-current="page"` when it is its Nav's route (RAC →
 * `data-current`) — the Nav's `NavRouteContext`, or the shown route (`CatalogCurrentRouteContext`,
 * as a SideNav) when the Nav sets none.
 */
export const CatalogNavLink = forwardRef<HTMLAnchorElement, LinkProps>(
  function CatalogNavLink(props, ref) {
    const navRoute = useContext(NavRouteContext);
    const shownRoute = useContext(CatalogCurrentRouteContext);
    if (navRoute === undefined) return <Link {...props} ref={ref} />;
    const route = navRoute ?? shownRoute;
    return (
      <Link
        {...props}
        ref={ref}
        aria-current={
          route && props.href === route ? "page" : props["aria-current"]
        }
      />
    );
  },
);
