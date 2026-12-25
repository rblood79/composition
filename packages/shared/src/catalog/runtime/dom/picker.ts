// ADR-353 Phase 2 — the `picker` DOM family: Select · ComboBox.
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import { type CatalogDomFamily } from "../domInstall";
import { INHERITED_ALL, catalogProviderRow } from "../providerContexts";
import { CatalogSelectValueRowGate } from "../selectValueTemplate.components";
import { BINDINGS_PICKER } from "./bindings.picker";
import { DELEGATED_PICKER } from "./delegated.picker";
import {
  ComboBoxContext,
  ComboBoxStateContext,
} from "react-aria-components/ComboBox";
import {
  SelectContext,
  SelectStateContext,
} from "react-aria-components/Select";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "picker",
  delegated: DELEGATED_PICKER,
  bindings: BINDINGS_PICKER,
  slotContexts: {
    Select: SelectContext,
    ComboBox: ComboBoxContext,
  },
  providerRows: [
    catalogProviderRow("Select", SelectContext, ["isDisabled", "isRequired"]),
    catalogProviderRow("ComboBox", ComboBoxContext, INHERITED_ALL),
  ],
  parts: {
    CatalogSelectValueRowGate,
    RacComboBoxStateContext: ComboBoxStateContext,
    RacSelectStateContext: SelectStateContext,
  },
};
