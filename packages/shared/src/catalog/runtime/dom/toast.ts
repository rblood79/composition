// ADR-353 Phase 2 — the `toast` DOM family: Toast.
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import { type CatalogDomFamily } from "../domInstall";
import { DELEGATED_TOAST } from "./delegated.toast";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "toast",
  delegated: DELEGATED_TOAST,
};
