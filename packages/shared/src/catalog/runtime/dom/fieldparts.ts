// ADR-353 Phase 2 — the `fieldparts` DOM family: 필드의 부품 (Label · Description · FieldError · FieldLabel · Input).
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import { FieldLabel } from "../../../components/FieldLabel";
import { type CatalogDomFamily } from "../domInstall";
import { BINDINGS_FIELDPARTS } from "./bindings.fieldparts";
import { FieldError } from "react-aria-components/FieldError";
import { Group, GroupContext } from "react-aria-components/Group";
import { Input, InputContext } from "react-aria-components/Input";
import { TextArea } from "react-aria-components/TextArea";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "fieldparts",
  bindings: BINDINGS_FIELDPARTS,
  internal: {
    fieldlabel: FieldLabel,
  },
  rac: {
    Input,
  },
  parts: {
    RacFieldError: FieldError,
    RacGroup: Group,
    RacGroupContext: GroupContext,
    RacInput: Input,
    RacInputContext: InputContext,
    RacTextArea: TextArea,
  },
};
