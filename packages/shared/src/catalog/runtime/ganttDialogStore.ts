// 열린 Gantt 편집기의 대상 (행 · 기간 · binding) 보관소 — `ganttDialogTarget.ts` (여는 쪽) 와
// `ganttTaskEditorOrigin.components.tsx` (그리는 쪽) 가 같이 읽는다. 여는 쪽이 편집기 컴포넌트를 import 하므로
// 편집기는 이 파일에서 읽어야 두 파일이 서로를 import 하지 않는다.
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

export function rememberGanttDialog(
  runtime: CatalogDomRuntime,
  id: string,
  target: GanttDialogTarget,
) {
  let open = targets.get(runtime);
  if (!open) {
    open = new Map();
    targets.set(runtime, open);
  }
  open.set(id, target);
}
export function ganttDialogTarget(runtime: CatalogDomRuntime, id: string) {
  return targets.get(runtime)?.get(id);
}
export function forgetGanttDialog(runtime: CatalogDomRuntime, id: string) {
  targets.get(runtime)?.delete(id);
}
