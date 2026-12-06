import GanttTaskEditorOrigin from "./ganttTaskEditorOrigin.components";
import { registerGanttEditor, isGanttEditor } from "./ganttDialogSurface";
import {
  rememberGanttDialog,
  type GanttDialogTarget,
} from "./ganttDialogStore";
import type { CatalogCompositionRoot } from "./compositionRoot";
import type { CatalogDomRuntime } from "./domBinding.runtime";

export {
  forgetGanttDialog,
  ganttDialogTarget,
  type GanttDialogTarget,
} from "./ganttDialogStore";

export function openGanttDialog(
  root: CatalogCompositionRoot,
  owner: string,
  runtime: CatalogDomRuntime | undefined,
  target: GanttDialogTarget,
) {
  // (ADR-334 — the editor is the Gantt root's part, the Table's sibling.)
  const table = root.domInputs.get(owner);
  const gantt = table && root.domInputs.get(table.parentId);
  const surface = gantt?.children
    .map((id) => root.domInputs.get(id))
    .find((child) => isGanttEditor(root, child));
  if (!surface || !runtime?.setRuntimeProps) return false;
  registerGanttEditor(GanttTaskEditorOrigin);
  rememberGanttDialog(runtime, surface.id, target);
  runtime.setRuntimeProps(surface.id, { isOpen: true });
  return true;
}
