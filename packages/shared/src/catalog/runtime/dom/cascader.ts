// ADR-353 Phase 2 — the `cascader` DOM family: Cascader.
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import {
  CatalogCascaderCount,
  CatalogCascaderCrumbText,
  CatalogCascaderOwnLabel,
} from "../cascader.components";
import { type CatalogDomFamily } from "../domInstall";
import { DELEGATED_CASCADER } from "./delegated.cascader";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "cascader",
  delegated: DELEGATED_CASCADER,
  parts: {
    CatalogCascaderCount,
    CatalogCascaderCrumbText,
    CatalogCascaderOwnLabel,
  },
};
