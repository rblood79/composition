// ADR-353 Phase 2 — the `breadcrumbs` DOM family: Breadcrumbs · Breadcrumb.
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import { Breadcrumb } from "../../../components/Breadcrumb";
import { Breadcrumbs } from "../../../components/Breadcrumbs";
import { type CatalogDomFamily } from "../domInstall";
import { DELEGATED_BREADCRUMBS } from "./delegated.breadcrumbs";
import {
  Breadcrumbs as RacBreadcrumbs,
  BreadcrumbsContext,
} from "react-aria-components/Breadcrumbs";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "breadcrumbs",
  delegated: DELEGATED_BREADCRUMBS,
  internal: {
    breadcrumbs: Breadcrumbs,
    // ADR-237 Phase 3 — Breadcrumbs 정적 자식 (Breadcrumb instance). RAC Breadcrumb + Link, render props 를 받는다.
    breadcrumb: Breadcrumb,
  },
  rac: {
    Breadcrumbs: RacBreadcrumbs,
  },
  slotContexts: {
    Breadcrumbs: BreadcrumbsContext,
  },
};
