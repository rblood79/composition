// ADR-353 Phase 2 — the `disclosure` DOM family: Disclosure · Accordion.
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import { type CatalogDomFamily } from "../domInstall";
import { catalogProviderRow } from "../providerContexts";
import { BINDINGS_DISCLOSURE } from "./bindings.disclosure";
import { DELEGATED_DISCLOSURE } from "./delegated.disclosure";
import { DisclosureContext } from "react-aria-components/Disclosure";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "disclosure",
  delegated: DELEGATED_DISCLOSURE,
  bindings: BINDINGS_DISCLOSURE,
  slotContexts: {
    Disclosure: DisclosureContext,
  },
  providerRows: [
    catalogProviderRow("Disclosure", DisclosureContext, ["isDisabled"]),
  ],
};
