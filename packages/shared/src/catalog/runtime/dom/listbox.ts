// ADR-353 Phase 2 — the `listbox` DOM family: ListBox · SelectBoxGroup.
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import { ListBox, ListBoxItem } from "../../../components/ListBox";
import { type CatalogDomFamily } from "../domInstall";
import { DELEGATED_LISTBOX } from "./delegated.listbox";
import {
  ListBox as RacListBox,
  ListBoxContext,
  ListBoxLoadMoreItem,
  ListBoxSection,
} from "react-aria-components/ListBox";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "listbox",
  delegated: DELEGATED_LISTBOX,
  internal: {
    listbox: ListBox,
    // ADR-234 Phase 3 — ListBox 정적 자식 (ListBoxItem instance).
    listboxitem: ListBoxItem,
  },
  rac: {
    ListBox: RacListBox,
    ListBoxSection,
  },
  slotContexts: {
    ListBox: ListBoxContext,
  },
  parts: {
    ListBoxLoadMoreItem,
  },
};
