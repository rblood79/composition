// ADR-353 Phase 2 — the `menu` DOM family: Menu · Autocomplete 와 메뉴 trigger.
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import { MenuButton } from "../../../components/Menu";
import { type CatalogDomFamily } from "../domInstall";
import { CatalogMenubarMenuTrigger } from "../menubar.components";
import { BINDINGS_MENU } from "./bindings.menu";
import { DELEGATED_MENU } from "./delegated.menu";
import { AutocompleteContext } from "react-aria-components/Autocomplete";
import {
  Menu,
  MenuContext,
  MenuItem,
  MenuLoadMoreItem,
  MenuSection,
} from "react-aria-components/Menu";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "menu",
  delegated: DELEGATED_MENU,
  bindings: BINDINGS_MENU,
  internal: {
    menu: MenuButton,
    menutrigger: CatalogMenubarMenuTrigger,
  },
  rac: {
    Menu,
    MenuSection,
  },
  slotContexts: {
    Menu: MenuContext,
    Autocomplete: AutocompleteContext,
  },
  parts: {
    MenuLoadMoreItem,
    RacMenuItem: MenuItem,
  },
};
