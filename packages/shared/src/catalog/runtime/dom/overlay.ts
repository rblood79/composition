// ADR-353 Phase 2 — the `overlay` DOM family: Dialog · Modal · Popover · Tooltip · Sheet · ContextualHelp.
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import {
  ContextualHelp,
  ContextualHelpButton,
} from "../../../components/ContextualHelp";
import { Dialog } from "../../../components/Dialog";
import { DialogTrigger } from "../../../components/DialogTrigger";
import { Modal } from "../../../components/Modal";
import { Tooltip } from "../../../components/Tooltip";
import { TooltipTrigger } from "../../../components/TooltipTrigger";
import { CatalogPopover } from "../CatalogPopover";
import { type CatalogDomFamily } from "../domInstall";
import { CatalogPreviewTriggerTarget } from "../previewTriggerTarget.components";
import { CatalogSheetTrigger } from "../sheetTrigger.components";
import { BINDINGS_OVERLAY } from "./bindings.overlay";
import { DialogContext } from "react-aria-components/Dialog";
import { PopoverContext } from "react-aria-components/Popover";
import { PreviewTrigger } from "react-aria-components/PreviewTrigger";
import {
  Sheet,
  SheetBackdrop,
  SheetContent,
  SheetOverlay,
  SheetTrigger,
} from "react-aria-components/Sheet";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "overlay",
  bindings: BINDINGS_OVERLAY,
  internal: {
    dialog: Dialog,
    dialogtrigger: DialogTrigger,
    // ADR-259 Phase 3: S2 ContextualHelp (RAC DialogTrigger) · a field's label row.
    contextualhelp: ContextualHelp,
    modal: Modal,
    popover: CatalogPopover,
    tooltip: Tooltip,
    // ADR-255: the Tooltip origin's root.
    tooltiptrigger: TooltipTrigger,
  },
  rac: {
    PreviewTrigger,
    Sheet,
    SheetBackdrop,
    SheetContent,
    SheetOverlay,
    SheetTrigger,
  },
  slotContexts: {
    Dialog: DialogContext,
    Popover: PopoverContext,
  },
  parts: {
    CatalogPreviewTriggerTarget,
    CatalogSheetTrigger,
    ContextualHelpButton,
  },
};
