import { ganttDropRange, workingDayMove } from "./ganttDropPolicy";
import { catalogTableColumnEntries } from "../resolution/tableColumns";
import type { CatalogConsumerNode } from "./compositionRoot";
import type { CatalogCompositionRoot } from "./compositionRoot";
import type { CatalogDomRuntime } from "./domBinding.runtime";
import type { TimelineTask } from "../resolution/tableTimelineSource";
import {
  readScheduleInstant,
  readScheduleSpan,
  scheduleWallOf,
  scheduleWallDay,
  scheduleWallDayStart,
  SCHEDULE_DAY_MS,
} from "../../collections/scheduleSpan";
import {
  commitScheduleWrite,
  sameScheduleBinding,
  scheduleBinding,
  scheduleStoredValue,
  wallText,
} from "./scheduleEditing";
import { tableTimelineScene, type GanttEdits } from "./tableTimelineScene";
import { newUuid } from "../../utils/uuid";
import type { ScheduleRefusal } from "./scheduleWriteRules";

export type GanttScene = NonNullable<ReturnType<typeof tableTimelineScene>>;
export type GanttBar = NonNullable<ReturnType<GanttScene["bars"]["get"]>>;
export interface GanttDraft {
  color?: string;
  resource?: string;
  storeKey?: string;
  /** Exact instants distinguish the two occurrences of a repeated local hour. */
  instants?: Partial<Record<"start" | "end", number>>;
  title: string;
  start: string;
  end: string;
  progress: number;
  rejected?: boolean;
}
export type GanttGesture = "move" | "start" | "end" | "progress";
export const ganttEdits = (
  runtime: CatalogDomRuntime | undefined,
  owner: string,
) => runtime?.overrideOf(owner)?.ganttEdits as GanttEdits | undefined;

/**
 * ADR-334 §6.1 — the When 「일정 변경」 is the Gantt's: a schedule written on its Table (the row
 * write's owner) is told to the Gantt root, once, after the write.
 */
export function ganttEventOwner(
  root: CatalogCompositionRoot,
  table: string,
): string {
  const parent = root.domInputs.get(root.domInputs.get(table)?.parentId ?? "");
  return parent?.ruleId === "Gantt" ? parent.id : table;
}

/**
 * The scene a running Gantt draws now (`useGanttScene`): the record's source at the axis view its
 * table state holds — a pan does not project the record again, so a bar it brought into view is
 * only in this one. An edit is checked against what is drawn.
 */
export function ganttSceneNow(
  root: CatalogCompositionRoot,
  owner: string,
  runtime: CatalogDomRuntime | undefined,
  edits = ganttEdits(runtime, owner),
  drawn?: readonly string[],
) {
  const table = root.domInputs.get(owner);
  return (
    table &&
    tableTimelineScene(
      table.props,
      root.environmentLocale,
      Date.now(),
      edits,
      runtime?.schedule?.tables?.tableState(owner).timeline,
      drawn,
    )
  );
}

export function ganttDraft(
  task: TimelineTask,
  zone: string,
): GanttDraft | undefined {
  const start = readScheduleInstant(task.start, zone),
    end = readScheduleInstant(task.end, zone);
  if (!start) return;
  return {
    storeKey: task.storeKey,
    resource: task.resource,
    instants: { start: start.instant, end: end?.instant },
    color: task.color,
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
/** A color change must not overwrite a date, title, parent key or another mapped role. */
export function ganttColorWritable(binding: ReturnType<typeof ganttBinding>) {
  if (!binding) return true;
  const field = binding.roles?.color;
  return (
    !!field &&
    binding.writable(field) &&
    !Object.entries(binding.roles ?? {}).some(
      ([role, key]) => role !== "color" && key === field,
    ) &&
    !Object.values(binding.hierarchy ?? {}).includes(field)
  );
}

export function ganttAccess(
  binding: ReturnType<typeof ganttBinding>,
  scene: GanttScene,
  bar: GanttBar,
) {
  const dates = !binding || binding.datesWritable;
  const editable =
    !scene.readOnly &&
    !bar.task.readOnly &&
    (!bar.task.series ||
      !!(
        binding?.writable(binding.roles?.recurringEventId) &&
        binding.writable(binding.roles?.originalStart)
      )) &&
    bar.kind !== "summary" &&
    (!binding || bar.task.storeKey !== undefined);
  return {
    color: editable && ganttColorWritable(binding),
    resource: editable && !!binding?.writable(binding.roles?.resource),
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
  targetTrack = bar.task.track,
): GanttDraft {
  if (mode === "progress")
    return {
      ...original,
      progress: Math.round(
        Math.min(
          100,
          Math.max(
            0,
            original.progress + (100 * dx) / Math.max(1, width * bar.fullWidth),
          ),
        ),
      ),
    };
  const start = readScheduleInstant(bar.task.start, scene.zone);
  if (!start || dx === 0) return original;
  const end = readScheduleInstant(bar.task.end, scene.zone);
  const edge = mode === "end" && end ? end : start;
  const delta = (dx * (scene.axis.end - scene.axis.start)) / Math.max(1, width);
  const dayGrid = scene.scale !== "day";
  const steps = scene.snap;
  const increment = steps * (dayGrid ? SCHEDULE_DAY_MS : 15 * 60_000);
  const midnight = (wall: number) => scheduleWallDayStart(wall, scene.zone);
  const wall = (instant: number) => scheduleWallOf(instant, scene.zone);
  const target = edge.instant + delta;
  // Anchor custom multi-day increments on the active period, so scrolling cannot move the grid.
  const origin = scene.axis.start - scene.view.offset;
  const originDay = scheduleWallDay(wall(origin));
  function snap(instant: number) {
    if (!dayGrid)
      return origin + Math.round((instant - origin) / increment) * increment;
    const day = scheduleWallDay(wall(instant));
    const floor =
      originDay + Math.floor((day - originDay) / increment) * increment;
    const left = midnight(floor),
      right = midnight(floor + increment);
    return instant - left < right - instant ? left : right;
  }
  const instant = snap(target);
  const draft: GanttDraft = { ...original, instants: {} };
  function set(key: "start" | "end", value: number, dayOnly: boolean) {
    const local = wall(value);
    draft[key] = wallText(
      local,
      dayOnly && value === midnight(scheduleWallDay(local)),
    );
    draft.instants![key] = value;
  }
  if (mode === "move") {
    set("start", instant, start.dateOnly);
    if (end) {
      const dayAligned =
        start.wall === scheduleWallDay(start.wall) &&
        end.wall === scheduleWallDay(end.wall);
      let until = instant + end.instant - start.instant;
      if (dayGrid && dayAligned)
        until = midnight(
          scheduleWallDay(wall(instant)) + end.wall - start.wall,
        );
      else if (dayGrid && start.dateOnly && !end.dateOnly) {
        // Mixed legacy data uses an exclusive end within a civil day. Keep its local wall time.
        const endWall = end.wall + scheduleWallDay(wall(instant)) - start.wall;
        until = readScheduleInstant(
          new Date(endWall).toISOString().slice(0, -1),
          scene.zone,
        )!.instant;
      }
      set("end", until, end.dateOnly);
    }
  } else if (mode === "start" && end) {
    const last = dayGrid
      ? midnight(scheduleWallDay(end.wall - 1) - (steps - 1) * SCHEDULE_DAY_MS)
      : end.instant - increment;
    set("start", Math.min(instant, last), start.dateOnly);
  } else if (mode === "end" && end) {
    const first = dayGrid
      ? midnight(scheduleWallDay(start.wall) + increment)
      : start.instant + increment;
    set("end", Math.max(instant, first), end.dateOnly);
  }
  const proposedStart = draft.instants?.start ?? start.instant;
  const proposedEnd = draft.instants?.end ?? end?.instant ?? proposedStart;
  if (proposedStart === undefined || proposedEnd === undefined) return draft;
  const proposal =
    mode === "move" &&
    dayGrid &&
    scene.workingDayMoves &&
    start.dateOnly &&
    end?.dateOnly
      ? workingDayMove(
          scene,
          { start: start.instant, end: end.instant },
          proposedStart,
        )
      : { start: proposedStart, end: proposedEnd };
  // (No working day left for the move — holidays to the last date.)
  if (!proposal) return { ...draft, rejected: true };
  const permitted = ganttDropRange(
    scene,
    targetTrack,
    targetTrack === bar.task.track ? bar.key : undefined,
    proposal,
    mode,
  );
  if (!permitted) return { ...draft, rejected: true };
  if (permitted.start !== proposedStart)
    set("start", permitted.start, start.dateOnly);
  if (end && permitted.end !== proposedEnd)
    set("end", permitted.end, end.dateOnly);
  return draft;
}

/** What a Gantt's write is judged by, besides its fields (`commitScheduleWrite`). */
const ganttWriteCheck = (
  scene: GanttScene,
  binding: NonNullable<ReturnType<typeof ganttBinding>>,
  onRefused?: (refusal: ScheduleRefusal) => void,
) => ({
  timeZone: scene.zone,
  series: {
    field: binding.roles?.recurringEventId,
    itemKey: binding.hierarchy?.value,
  },
  children: binding.hierarchy?.children,
  shown: scene.tasks.map((task) => task.storeKey),
  onRefused,
});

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
  onRefused?: (refusal: ScheduleRefusal) => void,
) {
  const ownerNode = root.domInputs.get(owner);
  const local = ganttEdits(runtime, owner);
  const scene = ganttSceneNow(root, owner, runtime, local);
  const bar = scene?.bars.get(key);
  if (
    draft.rejected ||
    !scene ||
    !bar ||
    bar.kind === "summary" ||
    !runtime ||
    scene.readOnly
  )
    return false;
  const binding = ganttBinding(root, owner, runtime);
  if (!sameScheduleBinding(opened, binding)) return false;
  const access = ganttAccess(binding, scene, bar);
  const movedInstant = (key: "start" | "end") =>
    draft.instants?.[key] !== original.instants?.[key]
      ? draft.instants?.[key]
      : undefined;
  const changed = (
    ["start", "end", "title", "progress", "resource", "color"] as const
  ).filter(
    (k) =>
      draft[k] !== original[k] ||
      ((k === "start" || k === "end") && movedInstant(k) !== undefined),
  );
  if (!changed.length) return true;
  if (
    changed.some((k) => !access[k]) ||
    !Number.isFinite(draft.progress) ||
    draft.progress < 0 ||
    draft.progress > 100
  )
    return false;
  const date = (key: "start" | "end") => {
    if (!changed.includes(key)) return bar.task[key];
    const text = draft[key];
    if (!text) return null;
    return (
      scheduleStoredValue(
        text,
        scene.zone,
        text.length === 10,
        movedInstant(key),
      ) ?? null
    );
  };
  const next = {
    ...bar.task,
    color: changed.includes("color") ? draft.color : bar.task.color,
    resource: changed.includes("resource") ? draft.resource : bar.task.resource,
    title: changed.includes("title") ? draft.title : bar.task.title,
    start: date("start"),
    end: date("end"),
    progress: changed.includes("progress") ? draft.progress : bar.task.progress,
  };
  // A date-only start widens a timed end to the next midnight. When an hour edit needs
  // finer precision, represent the latest start at its actual midnight in the same write.
  if (
    scene.scale === "day" &&
    changed.includes("end") &&
    movedInstant("end") !== undefined
  ) {
    const start = readScheduleInstant(next.start, scene.zone);
    const end = readScheduleInstant(next.end, scene.zone);
    if (start?.dateOnly && end && !end.dateOnly)
      next.start = new Date(start.instant).toISOString();
  }
  if (
    !readScheduleSpan(next, {
      timeZone: scene.zone,
      keepZeroLength: true,
      defaultDurationMinutes: 0,
    }).ok ||
    (draft.end && !next.end)
  )
    return false;
  if (
    changed.includes("start") ||
    changed.includes("end") ||
    changed.includes("resource")
  ) {
    const target = changed.includes("resource")
      ? [...scene.trackOf.values()].find(
          (track) => track.events && track.resource === draft.resource,
        )
      : scene.trackOf.get(bar.task.track);
    if (
      changed.includes("resource") &&
      scene.scheduleMode === "single" &&
      target?.events?.some((event) => event.start)
    )
      return false;
    if (
      !target ||
      target.readOnly ||
      (changed.includes("resource") && (target.summary || !target.resource))
    )
      return false;
    const from = readScheduleInstant(next.start, scene.zone)?.instant;
    const to = readScheduleInstant(next.end, scene.zone)?.instant ?? from;
    if (from == null || to == null) return false;
    const editMode =
      changed.includes("start") && !changed.includes("end")
        ? "start"
        : changed.includes("end") && !changed.includes("start")
          ? "end"
          : "move";
    const permitted = ganttDropRange(
      scene,
      target.key,
      target.key === bar.task.track ? bar.key : undefined,
      { start: from, end: to },
      editMode,
    );
    if (!permitted || permitted.start !== from || permitted.end !== to) {
      onRefused?.({ code: "overlap" });
      return false;
    }
  }
  if (binding) {
    const roles = binding.roles;
    if (
      !roles ||
      bar.task.storeKey === undefined ||
      original.storeKey !== bar.task.storeKey
    )
      return false;
    const fields = Object.fromEntries(changed.map((k) => [roles[k], next[k]]));
    // 기간 변경은 양쪽 필드를 같은 쓰기로 판정한다. 끄는 도중 한쪽이 삭제되거나 계산식이 되면 전부 거절된다.
    if (changed.includes("start") || changed.includes("end")) {
      if (!roles.start || !access.start) return false;
      fields[roles.start] = next.start;
      if (roles.end) fields[roles.end] = next.end;
    }
    if (bar.task.series) {
      const series = roles.recurringEventId,
        originalStart = roles.originalStart;
      if (
        !series ||
        !originalStart ||
        !runtime.schedule ||
        !roles.start ||
        !bar.task.occurrenceStart
      )
        return false;
      const exception: Record<string, unknown> = {
        [series]: bar.task.series,
        [originalStart]: bar.task.occurrenceStart,
        [roles.start]: next.start,
      };
      // (What was not edited is the series row's own value — a task's color is the one drawn.)
      const from = runtime.schedule.itemByStoreKey(
        binding.collectionId,
        bar.task.storeKey,
      ) as Readonly<Record<string, unknown>> | undefined;
      for (const role of [
        "end",
        "title",
        "progress",
        "resource",
        "color",
      ] as const) {
        if (role === "color" && !ganttColorWritable(binding)) continue;
        const field = roles[role];
        if (!field || !binding.writable(field)) continue;
        const value =
          role === "end" || changed.includes(role) || !from
            ? next[role]
            : from[field];
        if (value != null) exception[field] = value;
      }
      // (A series' occurrence: its exception row — one append, the series row untouched.)
      if (
        !commitScheduleWrite(
          runtime.schedule,
          binding.collectionId,
          { kind: "append", fields: exception },
          {
            ...ganttWriteCheck(scene, binding, onRefused),
            from: bar.task.storeKey,
            // (A value cleared is not in the new row: it is still judged.)
            asked: changed.flatMap((role) => roles[role] ?? []),
          },
        ).ok
      )
        return false;
    } else if (
      !runtime.schedule ||
      !commitScheduleWrite(
        runtime.schedule,
        binding.collectionId,
        { kind: "update", storeKey: bar.task.storeKey, fields },
        ganttWriteCheck(scene, binding, onRefused),
      ).ok
    )
      return false;
  } else {
    if (!runtime.setRuntimeProps) return false;
    const track = scene.trackOf.get(bar.task.track);
    if (track?.events) {
      const events = track.events.map((event) =>
        event.key === key ? next : event,
      );
      runtime.setRuntimeProps(owner, {
        ganttEdits: { ...local, [track.key]: { ...track, events } },
      });
    } else {
      runtime.setRuntimeProps(owner, { ganttEdits: { ...local, [key]: next } });
      if (ownerNode) updateSampleCells(root, ownerNode, runtime, key, next);
    }
  }
  runtime
    .handlersOf(ganttEventOwner(root, owner))
    .onEventChange?.(key, next.start, next.end);
  return true;
}

/** Derive both endpoints from the same local calendar and snap interval as the time axis. */
export function ganttSlot(
  scene: GanttScene,
  first: number,
  last: number,
  title: string,
): GanttDraft {
  const wholeDay = scene.scale !== "day";
  const origin = scene.axis.start - scene.view.offset;
  const interval = scene.snap * (wholeDay ? SCHEDULE_DAY_MS : 15 * 60_000);
  // Timed slots use elapsed instants so the two repeated hours at a DST fold stay distinct.
  const coordinate = (instant: number) =>
    wholeDay ? scheduleWallDay(scheduleWallOf(instant, scene.zone)) : instant;
  const base = coordinate(origin);
  const slot = (fraction: number) => {
    const position =
      scene.axis.start +
      Math.min(0.999999, Math.max(0, fraction)) *
        (scene.axis.end - scene.axis.start);
    return (
      base + Math.floor((coordinate(position) - base) / interval) * interval
    );
  };
  const instant = (position: number) =>
    wholeDay ? scheduleWallDayStart(position, scene.zone) : position;
  const start = instant(slot(Math.min(first, last))),
    end = instant(slot(Math.max(first, last)) + interval);
  return {
    title,
    start: wallText(scheduleWallOf(start, scene.zone), wholeDay),
    end: wallText(scheduleWallOf(end, scene.zone), wholeDay),
    instants: { start, end },
    progress: 0,
  };
}

export function createGanttSchedule(
  root: CatalogCompositionRoot,
  owner: string,
  runtime: CatalogDomRuntime,
  trackKey: string | undefined,
  opened: ReturnType<typeof ganttBinding>,
  initial: GanttDraft,
  draft: GanttDraft,
  onRefused?: (refusal: ScheduleRefusal) => void,
) {
  const table = root.domInputs.get(owner);
  const edits = ganttEdits(runtime, owner);
  const scene = ganttSceneNow(root, owner, runtime, edits);
  const binding = ganttBinding(root, owner, runtime);
  if (!scene || scene.readOnly || !sameScheduleBinding(opened, binding))
    return false;
  const track =
    trackKey === undefined ? undefined : scene.trackOf.get(trackKey);
  if (trackKey !== undefined && (!track || track.readOnly || track.summary))
    return false;
  if (
    track &&
    scene.scheduleMode === "single" &&
    (track.events ?? [track]).some((event) => event.start)
  )
    return false;
  const zone = scene.zone;
  function endpoint(key: "start" | "end") {
    const read = readScheduleInstant(draft[key], zone);
    const exact = draft.instants?.[key];
    return read &&
      exact !== undefined &&
      scheduleWallOf(exact, zone) === read.wall
      ? { ...read, instant: exact }
      : read;
  }
  const from = endpoint("start"),
    to = endpoint("end");
  if (
    !from ||
    !to ||
    to.instant < from.instant ||
    !Number.isFinite(draft.progress) ||
    draft.progress < 0 ||
    draft.progress > 100
  )
    return false;
  if (
    track &&
    !ganttDropRange(
      scene,
      track.key,
      undefined,
      { start: from.instant, end: to.instant },
      "create",
    )
  ) {
    onRefused?.({ code: "overlap" });
    return false;
  }
  const start = from.dateOnly
    ? draft.start
    : new Date(from.instant).toISOString();
  const end = to.dateOnly ? draft.end : new Date(to.instant).toISOString();
  // For a one-task row fill its empty dates. A resource owns multiple independent schedule records.
  if (
    binding &&
    track &&
    !track.events &&
    readScheduleInstant(track.start, zone)
  )
    return false;
  let key = trackKey;
  if (binding) {
    const { roles, writable } = binding;
    if (!runtime.schedule || !binding.datesWritable || !roles?.start)
      return false;
    const fields: Record<string, unknown> = { [roles.start]: start };
    if (roles.end) fields[roles.end] = end;
    const filling = track !== undefined && !track.events;
    for (const role of ["title", "progress", "color"] as const) {
      if (role === "color" && !ganttColorWritable(binding)) {
        if (draft.color !== initial.color) return false;
        continue;
      }
      const field = roles[role],
        changed = initial[role] !== draft[role];
      if (changed && !writable(field)) return false;
      if (
        field &&
        writable(field) &&
        draft[role] !== undefined &&
        (!filling || changed)
      )
        fields[field] = draft[role];
    }
    if (track?.events) {
      if (!roles.resource || !writable(roles.resource)) return false;
      fields[roles.resource] = track.resource;
    }
    if (track && !track.events) {
      if (
        !track.storeKey ||
        track.storeKey !== draft.storeKey ||
        !commitScheduleWrite(
          runtime.schedule,
          binding.collectionId,
          { kind: "update", storeKey: track.storeKey, fields },
          ganttWriteCheck(scene, binding, onRefused),
        ).ok
      )
        return false;
    } else {
      const added = commitScheduleWrite(
        runtime.schedule,
        binding.collectionId,
        { kind: "append", fields },
        ganttWriteCheck(scene, binding, onRefused),
      );
      if (!added.ok) return false;
      key = added.key;
    }
  } else {
    if (!track || !runtime.setRuntimeProps) return false;
    if (track.events || readScheduleInstant(track.start, zone)) {
      key = newUuid();
      const event = {
        key,
        start,
        end,
        title: draft.title,
        progress: draft.progress,
        color: draft.color,
      };
      const { events = [track], ...row } = track;
      runtime.setRuntimeProps(owner, {
        ganttEdits: {
          ...edits,
          [track.key]: { ...row, events: [...events, event] },
        },
      });
    } else {
      const next = {
        ...track,
        color: draft.color ?? track.color,
        start,
        end,
        title: draft.title,
        progress: draft.progress,
      };
      runtime.setRuntimeProps(owner, {
        ganttEdits: { ...edits, [track.key]: next },
      });
      updateSampleCells(root, table!, runtime, track.key, next);
    }
  }
  runtime
    .handlersOf(ganttEventOwner(root, owner))
    .onEventChange?.(key, start, end);
  return true;
}

export function deleteGanttSchedule(
  root: CatalogCompositionRoot,
  owner: string,
  runtime: CatalogDomRuntime,
  original: GanttBar,
  opened: ReturnType<typeof ganttBinding>,
) {
  const table = root.domInputs.get(owner);
  const edits = ganttEdits(runtime, owner);
  const scene = ganttSceneNow(root, owner, runtime, edits);
  const bar = scene?.bars.get(original.key);
  const binding = ganttBinding(root, owner, runtime);
  if (
    !scene ||
    !bar ||
    bar.task.series ||
    !sameScheduleBinding(opened, binding) ||
    !ganttAccess(binding, scene, bar).start ||
    bar.task.storeKey !== original.task.storeKey
  )
    return false;
  if (binding) {
    if (
      !bar.task.storeKey ||
      !runtime.schedule?.remove(binding.collectionId, [bar.task.storeKey], {
        storeKeys: true,
      }).ok
    )
      return false;
  } else {
    if (!runtime.setRuntimeProps) return false;
    const track = scene.trackOf.get(bar.task.track);
    if (track?.events) {
      const events = track.events.filter((event) => event.key !== bar.key);
      runtime.setRuntimeProps(owner, {
        ganttEdits: { ...edits, [track.key]: { ...track, events } },
      });
    } else {
      const next = { ...bar.task, start: null, end: null };
      runtime.setRuntimeProps(owner, {
        ganttEdits: { ...edits, [bar.key]: next },
      });
      updateSampleCells(root, table!, runtime, bar.key, next);
    }
  }
  runtime
    .handlersOf(ganttEventOwner(root, owner))
    .onEventChange?.(bar.key, null, null);
  return true;
}
