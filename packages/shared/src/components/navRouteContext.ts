import { createContext } from "react";
import type { ComponentSize } from "../types";

/**
 * The route a Nav marks, given to the Links below it (`Nav.tsx`): its `selectedRoute`, or `null` —
 * the shown route (the catalog runtime's Link reads it, as a SideNav). `undefined` = not in a Nav.
 * A leaf file: `Link.tsx` reads it and `Nav.tsx` re-exports `Link` (no file cycle).
 */
export const NavRouteContext = createContext<string | null | undefined>(
  undefined,
);

/**
 * The size a Nav gives the Links below it (public use — `<Nav size="S">`). `undefined` in a placed
 * Nav: the catalog runtime writes each Link's size itself.
 */
export const NavSizeContext = createContext<ComponentSize | undefined>(
  undefined,
);
