// ADR-353 Phase 2 — the `card` DOM family: Card · CardView · GridList 와 그 부품.
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import { GridList, GridListItem } from "../../../components/GridList";
import { type CatalogDomFamily } from "../domInstall";
import { CatalogImageCoordinator } from "../imageCoordinator.components";
import { BINDINGS_CARD } from "./bindings.card";
import { DELEGATED_CARD } from "./delegated.card";
import {
  GridList as RacGridList,
  GridListContext,
  GridListHeader,
  GridListLoadMoreItem,
  GridListSection,
} from "react-aria-components/GridList";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "card",
  delegated: DELEGATED_CARD,
  bindings: BINDINGS_CARD,
  internal: {
    gridlist: GridList,
    // ADR-234 Phase 3e — GridList 정적 자식 (GridListItem instance).
    gridlistitem: GridListItem,
  },
  rac: {
    GridList: RacGridList,
    GridListSection,
  },
  slotContexts: {
    GridList: GridListContext,
  },
  parts: {
    CatalogImageCoordinator,
    GridListLoadMoreItem,
    RacGridListHeader: GridListHeader,
  },
};
