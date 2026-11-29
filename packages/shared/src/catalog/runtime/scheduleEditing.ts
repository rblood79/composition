import { ROW_KEY_FIELDS } from "./cascaderLevels";
import { catalogBindingValue } from "./dataBinding";
import { resolveDateAxisRoles } from "../../collections/dateAxisRoles";
import {
  readScheduleInstant,
  readScheduleSpan,
} from "../../collections/scheduleSpan";
import type { CatalogPreviewSession } from "./catalogPreviewSession";
import type { DelegatedDomInput } from "./delegatedDom.runtime";
import type { CalendarEventRow } from "./eventCalendarSource";

export type ScheduleSession = Pick<
  CatalogPreviewSession,
  "append" | "updateMany" | "collections"
> & {
  readonly subscribe?: CatalogPreviewSession["subscribe"];
  readonly tables?: Pick<
    CatalogPreviewSession["tables"],
    "setTableState" | "tableState"
  >;
};
export type ScheduleDraft = {
  label: string;
  start: string;
  end: string;
  allDay: boolean;
  resource?: unknown;
};
export type ScheduleTarget = { row?: CalendarEventRow; draft: ScheduleDraft };
export const wallText = (wall: number, day: boolean) =>
  new Date(wall).toISOString().slice(0, day ? 10 : 19);

export function newScheduleTarget(
  date: string,
  minutes: number,
  length: number,
  resource?: string,
): ScheduleTarget {
  const wall = Date.parse(date + "T00:00:00Z") + minutes * 60_000;
  return {
    draft: {
      label: "",
      start: wallText(wall, false),
      end: wallText(wall + length * 60_000, false),
      allDay: false,
      resource,
    },
  };
}

export function editScheduleTarget(
  row: CalendarEventRow,
  zone: string,
  length: number,
): ScheduleTarget | undefined {
  const result = readScheduleSpan(row, {
    timeZone: zone,
    defaultDurationMinutes: length,
  });
  if (!result.ok) return;
  const { wallStart, wallEnd, allDay } = result.span;
  return {
    row,
    draft: {
      label: row.label,
      start: wallText(wallStart, allDay),
      end: wallText(wallEnd, allDay),
      allDay,
      resource: row.resource,
    },
  };
}

export function scheduleBinding(
  input: Pick<DelegatedDomInput, "root" | "schedule"> & {
    node: { id: string };
  },
  component: "EventCalendar" | "Gantt" = "EventCalendar",
) {
  const owner = input.root.domInputs.get(input.node.id);
  const entry =
    owner && input.root.runtime.graph.getEntry(owner.sourceId as never);
  const binding = catalogBindingValue(
    entry?.kind === "node" ? entry.binding : undefined,
  );
  if (!binding?.collectionId) return;
  const collection = input.schedule?.collections.find(
    (c) => c.id === binding.collectionId,
  );
  const roles = resolveDateAxisRoles(
    binding.fieldMap,
    collection?.schema,
    component,
  );
  const writable = (key?: string) => {
    if (!key) return false;
    const field = collection?.schema?.find((f) => f.key === key);
    return (
      !!collection &&
      (!collection.schema?.length || !!field) &&
      !field?.formula &&
      !(ROW_KEY_FIELDS as readonly string[]).includes(key) &&
      key !== binding.fieldMap?.value &&
      !(field?.id && field.id === binding.fieldMap?.value) &&
      !(
        collection.keyField &&
        (field?.id === collection.keyField || key === collection.keyField)
      )
    );
  };
  /** The start · end fields can both be written (and are two fields). */
  const datesWritable =
    writable(roles?.start) &&
    (!roles?.end || writable(roles.end)) &&
    roles?.start !== roles?.end;
  return { collectionId: binding.collectionId, roles, writable, datesWritable };
}

/** The binding is still the one a form opened with — a save never writes into another row's fields. */
export const sameScheduleBinding = (
  a: ReturnType<typeof scheduleBinding>,
  b: ReturnType<typeof scheduleBinding>,
) =>
  a?.collectionId === b?.collectionId &&
  JSON.stringify(a?.roles) === JSON.stringify(b?.roles);

/** 저장 직전에 현재 그래프와 schema를 다시 읽는다. 폼을 열어 둔 사이 연결이 바뀌어도 다른 행에 쓰지 않는다. */
export function writeSchedule(
  input: DelegatedDomInput,
  target: ScheduleTarget,
  draft: ScheduleDraft,
  zone: string,
  openedBinding: ReturnType<typeof scheduleBinding>,
  local: (row: CalendarEventRow) => void,
) {
  const current = scheduleBinding(input);
  const owner = input.root.domInputs.get(input.node.id);
  if (
    !owner ||
    owner.props.isReadOnly ||
    !sameScheduleBinding(current, openedBinding)
  )
    return false;
  function stored(key: "start" | "end") {
    if (
      target.row &&
      target.draft[key] === draft[key] &&
      target.draft.allDay === draft.allDay
    )
      return target.row[key];
    const value = readScheduleInstant(draft[key], zone);
    return (
      value &&
      (draft.allDay ? draft[key] : new Date(value.instant).toISOString())
    );
  }
  const startValue = stored("start"),
    endValue = stored("end");
  const start = readScheduleInstant(startValue, zone);
  const end = readScheduleInstant(endValue ?? draft.end, zone);
  if (
    !start ||
    ((!current || current.roles?.end) && (!end || end.instant <= start.instant))
  )
    return false;
  if (!current) {
    const key = target.row?.key ?? crypto.randomUUID();
    local({
      ...target.row,
      ...draft,
      key,
      start: startValue,
      end: endValue,
    });
    return key;
  }
  const { roles, writable, collectionId } = current;
  if (!input.schedule || !roles?.start || !current.datesWritable) return false;
  const fields: Record<string, unknown> = { [roles.start]: startValue };
  if (roles.end && endValue != null) fields[roles.end] = endValue;
  if (
    roles.title &&
    writable(roles.title) &&
    (!target.row || target.draft.label !== draft.label)
  )
    fields[roles.title] = draft.label;
  if (
    roles.allDay &&
    writable(roles.allDay) &&
    (!target.row || target.draft.allDay !== draft.allDay)
  )
    fields[roles.allDay] = draft.allDay;
  if (
    roles.resource &&
    writable(roles.resource) &&
    draft.resource !== undefined &&
    (!target.row || target.draft.resource !== draft.resource)
  )
    fields[roles.resource] = draft.resource;
  if (!target.row) {
    const result = input.schedule.append(collectionId, fields, undefined, {
      atomic: true,
    });
    return result.ok ? result.key : undefined;
  }
  const row = input.root.domInputs.get(target.row.key);
  const key = target.row.collectionKey ?? (row && String(row.props.id));
  if (key === undefined) return false;
  return (
    input.schedule.updateMany(collectionId, [{ key, fields }], { atomic: true })
      .ok && key
  );
}
