// ADR-353 Phase 2 — the `upload` DOM family: FileTrigger · FileUpload · DropZone · ImageCropper.
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import { FileUpload } from "../../../components/FileUpload";
import { DropZoneIntake } from "../../../upload/intakeAdapters";
import { type CatalogDomFamily } from "../domInstall";
import { DELEGATED_UPLOAD } from "./delegated.upload";
import { DropZoneContext } from "react-aria-components/DropZone";
import { FileTrigger } from "react-aria-components/FileTrigger";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "upload",
  delegated: DELEGATED_UPLOAD,
  internal: {
    // (S2 체크리스트 §4.1, 2026-11-23: the DropZone through its FileUpload intake — a drop goes to the
    //  nearest FileUpload's queue and its `isDisabled` disables the zone, as `FileTriggerIntake` does for the
    //  FileTrigger. Outside a FileUpload it is the plain DropZone.)
    dropzone: DropZoneIntake,
    fileupload: FileUpload,
  },
  rac: {
    FileTrigger,
  },
  slotContexts: {
    DropZone: DropZoneContext,
  },
};
