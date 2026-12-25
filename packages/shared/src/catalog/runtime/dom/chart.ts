// ADR-353 Phase 2 — the `chart` DOM family: Chart.
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import { Chart } from "../../../components/Chart";
import { type CatalogDomFamily } from "../domInstall";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "chart",
  internal: {
    chart: Chart,
  },
};
