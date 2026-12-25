// ADR-353 Phase 2 — the `tokenfield` DOM family: TokenField.
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import { type CatalogDomFamily } from "../domInstall";
import { CatalogTokenFieldError } from "../tokenField.components";
import { DELEGATED_TOKENFIELD } from "./delegated.tokenfield";
import { Token } from "react-aria-components/TokenField";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "tokenfield",
  delegated: DELEGATED_TOKENFIELD,
  rac: {
    Token,
  },
  parts: {
    CatalogTokenFieldError,
  },
};
