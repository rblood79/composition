// ADR-353 Phase 2 — the `textfield` DOM family: TextField · TextArea · SearchField · NumberField · OtpInput · Field · Form.
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import { type CatalogDomFamily } from "../domInstall";
import { OtpCodeInput } from "../otpInput.components";
import {
  PasswordVisibilityButton,
  PasswordVisibilityInput,
  usePasswordGlyphName,
} from "../passwordVisibility.components";
import { INHERITED_ALL, catalogProviderRow } from "../providerContexts";
import { DELEGATED_TEXTFIELD } from "./delegated.textfield";
import { Form } from "react-aria-components/Form";
import {
  NumberField,
  NumberFieldContext,
} from "react-aria-components/NumberField";
import {
  SearchField,
  SearchFieldContext,
} from "react-aria-components/SearchField";
import { TextField, TextFieldContext } from "react-aria-components/TextField";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "textfield",
  delegated: DELEGATED_TEXTFIELD,
  rac: {
    Form,
    NumberField,
    SearchField,
    TextField,
  },
  slotContexts: {
    TextField: TextFieldContext,
    NumberField: NumberFieldContext,
    SearchField: SearchFieldContext,
  },
  providerRows: [
    catalogProviderRow("TextField", TextFieldContext, INHERITED_ALL),
    catalogProviderRow("NumberField", NumberFieldContext, INHERITED_ALL),
    catalogProviderRow("SearchField", SearchFieldContext, INHERITED_ALL),
  ],
  parts: {
    OtpCodeInput,
    PasswordVisibilityButton,
    PasswordVisibilityInput,
    usePasswordGlyphName,
  },
};
