// ADR-353 Phase 2 — the `toggle` DOM family: Checkbox · Radio · Switch · ToggleButton · SegmentedControl.
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import { ToggleIndicatorPart } from "../delegatedDom.components";
import { type CatalogDomFamily } from "../domInstall";
import {
  INHERITED_ALL,
  INHERITED_EDITABLE,
  catalogProviderRow,
} from "../providerContexts";
import { DELEGATED_TOGGLE } from "./delegated.toggle";
import { CheckboxFieldContext } from "react-aria-components";
import { Checkbox, CheckboxContext } from "react-aria-components/Checkbox";
import {
  CheckboxGroup,
  CheckboxGroupContext,
} from "react-aria-components/CheckboxGroup";
import {
  Radio,
  RadioGroup,
  RadioGroupContext,
} from "react-aria-components/RadioGroup";
import { Switch, SwitchContext } from "react-aria-components/Switch";
import {
  ToggleButton,
  ToggleButtonContext,
} from "react-aria-components/ToggleButton";
import {
  ToggleButtonGroup,
  ToggleButtonGroupContext,
} from "react-aria-components/ToggleButtonGroup";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "toggle",
  delegated: DELEGATED_TOGGLE,
  rac: {
    Checkbox,
    CheckboxGroup,
    Radio,
    RadioGroup,
    Switch,
    ToggleButton,
    ToggleButtonGroup,
  },
  slotContexts: {
    Checkbox: CheckboxFieldContext,
    ToggleButtonGroup: ToggleButtonGroupContext,
    ToggleButton: ToggleButtonContext,
    CheckboxGroup: CheckboxGroupContext,
    RadioGroup: RadioGroupContext,
    Switch: SwitchContext,
  },
  providerRows: [
    catalogProviderRow("ToggleButton", ToggleButtonContext, ["isDisabled"]),
    catalogProviderRow("ToggleButtonGroup", ToggleButtonGroupContext, [
      "isDisabled",
    ]),
    catalogProviderRow("Checkbox", CheckboxContext, INHERITED_ALL),
    catalogProviderRow("CheckboxGroup", CheckboxGroupContext, INHERITED_ALL),
    catalogProviderRow("Switch", SwitchContext, INHERITED_EDITABLE),
    catalogProviderRow("RadioGroup", RadioGroupContext, INHERITED_ALL),
  ],
  parts: {
    RacRadioGroup: RadioGroup,
    ToggleIndicatorPart,
  },
};
