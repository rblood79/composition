// ADR-353 Phase 2 — the `nav` DOM family: Nav · SideNav · Pagination.
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import { type CatalogDomFamily } from "../domInstall";
import { BINDINGS_NAV } from "./bindings.nav";
import { DELEGATED_NAV } from "./delegated.nav";
import { NavigationTreeContext } from "react-aria-components/NavigationTree";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "nav",
  delegated: DELEGATED_NAV,
  bindings: BINDINGS_NAV,
  slotContexts: {
    NavigationTree: NavigationTreeContext,
  },
};
