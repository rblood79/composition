// ADR-353 Phase 2 — the `display` DOM family: 표시 전용 (Badge · StatusLight · Avatar · ProgressCircle · Keyboard · LabeledValue · Separator · Header).
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import { Avatar } from "../../../components/Avatar";
import { Badge } from "../../../components/Badge";
import { ProgressCircle } from "../../../components/ProgressCircle";
import { StatusLight } from "../../../components/StatusLight";
import { type CatalogDomFamily } from "../domInstall";
import { CatalogKeyboard } from "../domRegistry.components";
import { BINDINGS_DISPLAY } from "./bindings.display";
import { Header } from "react-aria-components/Header";
import { KeyboardContext } from "react-aria-components/Keyboard";
import { Separator, SeparatorContext } from "react-aria-components/Separator";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "display",
  bindings: BINDINGS_DISPLAY,
  internal: {
    keyboard: CatalogKeyboard,
    badge: Badge,
    statuslight: StatusLight,
    avatar: Avatar,
    progresscircle: ProgressCircle,
  },
  rac: {
    Header,
    Separator,
  },
  slotContexts: {
    Keyboard: KeyboardContext,
    Separator: SeparatorContext,
  },
};
