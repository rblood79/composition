/**
 * ADR-336 Phase 4 (F10) — the schedule editors' frame, one builder for both roots: `Modal >
 * Dialog > heading(s) + Form (fields · error · actions) > ButtonGroup (buttons)`. A root gives its
 * part maker (its node shape — ids · fixed parts · words), the part names and its fields; the
 * builder places the frame's nodes and fills the ButtonGroup's slot with the root's buttons. The
 * template ids are the root's (HC2).
 */
import { buttonGroupFill } from "./fixedTemplateParts";
import type {
  LibraryTemplateId,
  LibraryTemplateNode,
  PropValues,
} from "./types";

export type ScheduleDialogPart = (
  name: string,
  definition: string,
  children?: readonly string[],
  props?: PropValues,
) => LibraryTemplateNode;

export interface ScheduleDialogFrame {
  /** The Dialog's part name (`dialog` · `body`). */
  readonly dialog: string;
  /** The heading part(s), built by the root (their words are its own). */
  readonly headings: readonly string[];
  /** The Form's fields, in order, before the error and the actions. */
  readonly fields: readonly string[];
  /** The ButtonGroup's buttons, in order, built by the root. */
  readonly buttons: readonly string[];
}

/** The frame's nodes, each made by the root's `part`: Modal · Dialog · Form · actions. */
export function scheduleDialogFrame(
  part: ScheduleDialogPart,
  id: (name: string) => LibraryTemplateId,
  frame: ScheduleDialogFrame,
): {
  modal: LibraryTemplateNode;
  dialog: LibraryTemplateNode;
  form: LibraryTemplateNode;
  actions: () => LibraryTemplateNode;
} {
  const modal = part("", "type-Modal", [frame.dialog], { isDismissable: true });
  const dialog = part(frame.dialog, "type-Dialog", [...frame.headings, "form"]);
  const form = part("form", "type-Form", [...frame.fields, "error", "actions"]);
  return {
    modal,
    dialog,
    form,
    // (After the root's fields — a root that collects its nodes in order keeps its order.)
    actions: () => {
      const node = part("actions", "origin-component-buttongroup", [
        ...frame.buttons,
      ]);
      node.slotFills = buttonGroupFill(frame.buttons.map(id));
      return node;
    },
  };
}
