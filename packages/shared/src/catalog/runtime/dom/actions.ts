// ADR-353 Phase 2 — the `actions` DOM family: ActionBar · ActionButtonGroup · ButtonGroup · Toolbar.
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import { CatalogActionBarHost } from "../actionBarHost.components";
import { type CatalogDomFamily } from "../domInstall";
import { DELEGATED_ACTIONS } from "./delegated.actions";
import { ToolbarContext } from "react-aria-components/Toolbar";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "actions",
  delegated: DELEGATED_ACTIONS,
  slotContexts: {
    Toolbar: ToolbarContext,
  },
  parts: {
    CatalogActionBarHost,
  },
};
