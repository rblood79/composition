// ADR-353 Phase 2 — the `filterbar` DOM family: FilterBar.
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import { type CatalogDomFamily } from "../domInstall";
import { DELEGATED_FILTERBAR } from "./delegated.filterbar";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "filterbar",
  delegated: DELEGATED_FILTERBAR,
};
