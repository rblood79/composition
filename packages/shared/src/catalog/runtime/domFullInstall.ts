/**
 * ADR-353 Phase 2 — installs every DOM family. Builder · Preview · tests import this module once at
 * their entry (as they do the whole icon set — `@composition/rendering/icons/lucideIcons`); Publish does
 * not — it installs the families its document names (`installCatalogDomFamilies`).
 *
 * A side-effect module: importing it is the install.
 */
import { installCatalogDomFamily } from "./domInstall";
import { DOM_FAMILY as ACTIONS } from "./dom/actions";
import { DOM_FAMILY as BREADCRUMBS } from "./dom/breadcrumbs";
import { DOM_FAMILY as BUTTON } from "./dom/button";
import { DOM_FAMILY as CARD } from "./dom/card";
import { DOM_FAMILY as CAROUSEL } from "./dom/carousel";
import { DOM_FAMILY as CASCADER } from "./dom/cascader";
import { DOM_FAMILY as CHART } from "./dom/chart";
import { DOM_FAMILY as COLOR } from "./dom/color";
import { DOM_FAMILY as DATE } from "./dom/date";
import { DOM_FAMILY as DISCLOSURE } from "./dom/disclosure";
import { DOM_FAMILY as DISPLAY } from "./dom/display";
import { DOM_FAMILY as FIELDPARTS } from "./dom/fieldparts";
import { DOM_FAMILY as FILTERBAR } from "./dom/filterbar";
import { DOM_FAMILY as GANTT } from "./dom/gantt";
import { DOM_FAMILY as LISTBOX } from "./dom/listbox";
import { DOM_FAMILY as MENU } from "./dom/menu";
import { DOM_FAMILY as NAV } from "./dom/nav";
import { DOM_FAMILY as OVERLAY } from "./dom/overlay";
import { DOM_FAMILY as PICKER } from "./dom/picker";
import { DOM_FAMILY as RANGE } from "./dom/range";
import { DOM_FAMILY as RESIZABLE } from "./dom/resizable";
import { DOM_FAMILY as SCHEDULE } from "./dom/schedule";
import { DOM_FAMILY as STEPS } from "./dom/steps";
import { DOM_FAMILY as TABLE } from "./dom/table";
import { DOM_FAMILY as TABS } from "./dom/tabs";
import { DOM_FAMILY as TAGS } from "./dom/tags";
import { DOM_FAMILY as TEXTFIELD } from "./dom/textfield";
import { DOM_FAMILY as TOAST } from "./dom/toast";
import { DOM_FAMILY as TOGGLE } from "./dom/toggle";
import { DOM_FAMILY as TOKENFIELD } from "./dom/tokenfield";
import { DOM_FAMILY as TREE } from "./dom/tree";
import { DOM_FAMILY as UPLOAD } from "./dom/upload";

/** Every family, in the key table's order. */
export const CATALOG_DOM_FAMILIES_ALL = [
  ACTIONS,
  BREADCRUMBS,
  BUTTON,
  CARD,
  CAROUSEL,
  CASCADER,
  CHART,
  COLOR,
  DATE,
  DISCLOSURE,
  DISPLAY,
  FIELDPARTS,
  FILTERBAR,
  GANTT,
  LISTBOX,
  MENU,
  NAV,
  OVERLAY,
  PICKER,
  RANGE,
  RESIZABLE,
  SCHEDULE,
  STEPS,
  TABLE,
  TABS,
  TAGS,
  TEXTFIELD,
  TOAST,
  TOGGLE,
  TOKENFIELD,
  TREE,
  UPLOAD,
] as const;

for (const family of CATALOG_DOM_FAMILIES_ALL) installCatalogDomFamily(family);
