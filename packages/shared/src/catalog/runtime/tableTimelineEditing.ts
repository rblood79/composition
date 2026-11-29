import { catalogTableColumnEntries } from "../resolution/tableColumns";
import type { CatalogConsumerNode } from "./compositionRoot";
import type { CatalogCompositionRoot } from "./compositionRoot";
import type { CatalogDomRuntime } from "./domBinding.runtime";
import type { TimelineTask } from "../resolution/tableTimelineSource";
import {
  readScheduleInstant,
  readScheduleSpan,
} from "../../collections/scheduleSpan";
import { scheduleBinding, wallText } from "./scheduleEditing";
import { shiftTimelineWall } from "./tableTimelineDates";
import { tableTimelineScene, type GanttEdits } from "./tableTimelineScene";

export type GanttScene = NonNullable<ReturnType<typeof tableTimelineScene>>;
export type GanttBar = NonNullable<ReturnType<GanttScene["bars"]["get"]>>;
export interface GanttDraft {
  title: string;
  start: string;
  end: string;
  progress: number;
}
export type GanttGesture = "move" | "start" | "end" | "progress";
export const ganttEdits = (
  runtime: CatalogDomRuntime | undefined,
  owner: string,
) => runtime?.overrideOf(owner)?.ganttEdits as GanttEdits | undefined;

export function ganttDraft(
  task: TimelineTask,
  zone: string,
): GanttDraft | undefined {
  const start = readScheduleInstant(task.start, zone),
    end = readScheduleInstant(task.end, zone);
  if (!start) return;
  return {
    title: task.title,
    start: wallText(start.wall, start.dateOnly),
    end: end ? wallText(end.wall, end.dateOnly) : "",
    progress: Math.max(0, Math.min(100, Number(task.progress) || 0)),
  };
}
export function ganttBinding(
  root: CatalogCompositionRoot,
  owner: string,
  runtime?: CatalogDomRuntime,
) {
  return scheduleBinding(
    { root, node: { id: owner }, schedule: runtime?.schedule },
    "Gantt",
  );
}
export function ganttAccess(
  binding: ReturnType<typeof ganttBinding>,
  scene: GanttScene,
  bar: GanttBar,
) {
  const dates =
    !binding ||
    (binding.writable(binding.roles?.start) &&
      (!binding.roles?.end || binding.writable(binding.roles.end)) &&
      binding.roles?.start !== binding.roles?.end);
  const editable = !scene.readOnly && bar.kind !== "summary";
  return {
    start: editable && dates,
    end: editable && dates && (!binding || !!binding.roles?.end),
    title: editable && (!binding || binding.writable(binding.roles?.title)),
    progress:
      editable && (!binding || binding.writable(binding.roles?.progress)),
  };
}
export function dragGanttDraft(
  scene: GanttScene,
  bar: GanttBar,
  original: GanttDraft,
  mode: GanttGesture,
  dx: number,
  width: number,
): GanttDraft {
  if (mode === "progress")
    return {
      ...original,
      progress: Math.round(
        Math.min(
          100,
          Math.max(
            0,
            original.progress + (100 * dx) / Math.max(1, width * bar.width),
          ),
        ),
      ),
    };
  const units =
    Math.round((dx * scene.axis.width) / (Math.max(1, width) * scene.snap)) *
    scene.snap;
  const shifted = (text: string, amount: number) => {
    const value = readScheduleInstant(text, scene.zone);
    return value
      ? wallText(
          shiftTimelineWall(value.wall, scene.scale, amount),
          value.dateOnly,
        )
      : text;
  };
  const draft = { ...original };
  if (mode !== "end") draft.start = shifted(original.start, units);
  if (mode !== "start" && original.end)
    draft.end = shifted(original.end, units);
  if (mode === "start" && draft.end && draft.start >= draft.end)
    draft.start = shifted(draft.end, -scene.snap);
  if (mode === "end" && draft.end <= draft.start)
    draft.end = shifted(draft.start, scene.snap);
  return draft;
}

/** 편집 세션에만 있는 표본 행도 막대와 같은 값을 옆의 텍스트 칸에 표시한다. */
function updateSampleCells(
  root: CatalogCompositionRoot,
  table: CatalogConsumerNode,
  runtime: CatalogDomRuntime,
  key: string,
  task: TimelineTask,
) {
  const entries = catalogTableColumnEntries(table.props);
  if (!entries) return;
  function visit(node: CatalogConsumerNode): CatalogConsumerNode | undefined {
    for (const id of node.children) {
      const child = root.domInputs.get(id);
      if (!child) continue;
      if (child.bindingId === "cell" && child.props.catalogTimelinePart === key)
        return node;
      if (child.bindingId !== "cell") {
        const row = visit(child);
        if (row) return row;
      }
    }
  }
  const row = visit(table);
  if (!row) return;
  const cells = row.children
    .map((id) => root.domInputs.get(id))
    .filter((cell) => cell?.bindingId === "cell");
  for (const [role, value] of [
    ["task", task.title],
    ["start", task.start],
    ["end", task.end],
  ] as const) {
    const entry = entries.find((e) => e.key === role);
    const cell = entry && cells[entry.place];
    if (cell)
      runtime.setRuntimeProps?.(cell.id, { children: String(value ?? "") });
  }
}
/** 현재의 binding과 편집 권한을 놓는 순간 다시 읽고, 바뀐 필드를 한 transaction으로 기록한다. */
export function saveGanttTask(
  root: CatalogCompositionRoot,
  owner: string,
  runtime: CatalogDomRuntime | undefined,
  key: string,
  opened: ReturnType<typeof ganttBinding>,
  original: GanttDraft,
  draft: GanttDraft,
) {
  const ownerNode = root.domInputs.get(owner);
  const local = ganttEdits(runtime, owner);
  const scene =
    ownerNode &&
    tableTimelineScene(
      ownerNode.props,
      root.environmentLocale,
      Date.now(),
      local,
    );
  const bar = scene?.bars.get(key);
  if (!scene || !bar || !runtime || scene.readOnly) return false;
  const binding = ganttBinding(root, owner, runtime);
  if (
    opened?.collectionId !== binding?.collectionId ||
    JSON.stringify(opened?.roles) !== JSON.stringify(binding?.roles)
  )
    return false;
  const access = ganttAccess(binding, scene, bar);
  const changed = (Object.keys(draft) as (keyof GanttDraft)[]).filter(
    (k) => draft[k] !== original[k],
  );
  if (!changed.length) return true;
  if (
    changed.some((k) => !access[k]) ||
    !Number.isFinite(draft.progress) ||
    draft.progress < 0 ||
    draft.progress > 100
  )
    return false;
  const date = (text: string, before: string, value: unknown) =>
    text === before
      ? value
      : !text
        ? null
        : text.length === 10
          ? text
          : new Date(
              readScheduleInstant(text, scene.zone)?.instant ?? NaN,
            ).toJSON();
  const next = {
    ...bar.task,
    title: draft.title,
    start: date(draft.start, original.start, bar.task.start),
    end: date(draft.end, original.end, bar.task.end),
    progress: draft.progress,
  };
  if (
    !readScheduleSpan(next, {
      timeZone: scene.zone,
      keepZeroLength: true,
      defaultDurationMinutes: 0,
    }).ok ||
    (draft.end && !next.end)
  )
    return false;
  if (binding) {
    const roles = binding.roles;
    if (!roles) return false;
    const fields = Object.fromEntries(changed.map((k) => [roles[k], next[k]]));
    // 기간 변경은 양쪽 필드를 같은 쓰기로 판정한다. 끄는 도중 한쪽이 삭제되거나 계산식이 되면 전부 거절된다.
    if (changed.includes("start") || changed.includes("end")) {
      if (!roles.start || !access.start) return false;
      fields[roles.start] = next.start;
      if (roles.end) fields[roles.end] = next.end;
    }
    if (
      !runtime.schedule?.updateMany(binding.collectionId, [{ key, fields }], {
        atomic: true,
      }).ok
    )
      return false;
  } else {
    if (!runtime.setRuntimeProps) return false;
    runtime.setRuntimeProps(owner, { ganttEdits: { ...local, [key]: next } });
    if (ownerNode) updateSampleCells(root, ownerNode, runtime, key, next);
  }
  runtime.handlersOf(owner).onEventChange?.(key, next.start, next.end);
  return true;
}
