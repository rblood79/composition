// ADR-353 Phase 2 — the `tabs` DOM family: Tabs.
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import { Tab, Tabs } from "../../../components/Tabs";
import { type CatalogDomFamily } from "../domInstall";
import { catalogProviderRow } from "../providerContexts";
import { DELEGATED_TABS } from "./delegated.tabs";
import { TabsContext } from "react-aria-components/Tabs";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "tabs",
  delegated: DELEGATED_TABS,
  internal: {
    tabs: Tabs,
    // ADR-234 Phase 3 — TabList 정적 자식 (Tab instance). RAC Tab 이라 render props 를 받는다.
    tab: Tab,
  },
  slotContexts: {
    Tabs: TabsContext,
  },
  providerRows: [catalogProviderRow("Tabs", TabsContext, ["isDisabled"])],
};
