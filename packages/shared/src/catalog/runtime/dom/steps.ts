// ADR-353 Phase 2 — the `steps` DOM family: StepList · Stepper.
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import { type CatalogDomFamily } from "../domInstall";
import { DELEGATED_STEPS } from "./delegated.steps";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "steps",
  delegated: DELEGATED_STEPS,
};
