// ADR-353 Phase 2 — the `schedule` DOM family: EventCalendar · Timeline.
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import { type CatalogDomFamily } from "../domInstall";
import { DELEGATED_SCHEDULE } from "./delegated.schedule";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "schedule",
  delegated: DELEGATED_SCHEDULE,
};
