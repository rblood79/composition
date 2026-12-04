import GanttTaskEditorOrigin from "./ganttTaskEditorOrigin.components";
import { registerGanttEditor, isGanttEditor } from "./ganttDialogSurface";
import type { CatalogCompositionRoot } from "./compositionRoot";
import type { CatalogDomRuntime } from "./domBinding.runtime";
import type {
  ganttBinding,
  GanttBar,
  GanttDraft,
} from "./tableTimelineEditing";

/** 열 때의 행·기간·binding을 유지한다. 문서나 Remember state에 쓰지 않는다. */
export interface GanttDialogTarget {
  kind: "edit" | "create";
  key: string;
  initial: GanttDraft;
  bar?: GanttBar;
  binding: ReturnType<typeof ganttBinding>;
}

const targets = new WeakMap<
  CatalogDomRuntime,
  Map<string, GanttDialogTarget>
>();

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
  let open = targets.get(runtime);
  if (!open) {
    open = new Map();
    targets.set(runtime, open);
  }
  registerGanttEditor(GanttTaskEditorOrigin);
  open.set(surface.id, target);
  runtime.setRuntimeProps(surface.id, { isOpen: true });
  return true;
}

export function ganttDialogTarget(runtime: CatalogDomRuntime, id: string) {
  return targets.get(runtime)?.get(id);
}
export function forgetGanttDialog(runtime: CatalogDomRuntime, id: string) {
  targets.get(runtime)?.delete(id);
}
