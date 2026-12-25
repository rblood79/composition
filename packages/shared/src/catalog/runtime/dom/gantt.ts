// ADR-353 Phase 2 — the `gantt` DOM family: Gantt.
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import { type CatalogDomFamily } from "../domInstall";
import { BINDINGS_GANTT } from "./bindings.gantt";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "gantt",
  bindings: BINDINGS_GANTT,
};
