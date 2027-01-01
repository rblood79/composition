import { boundParentRef } from "../../collections/hierarchy";
import { isDerivedField } from "../../collections/derivedField";
import { collectionRowKeyOf, ROW_KEY_FIELDS } from "./cascaderLevels";
import { storeKeyOf } from "./collectionStoreKeys";
import { catalogBindingValue } from "./dataBinding";
import { resolveDateAxisRoles } from "../../collections/dateAxisRoles";
import { resolveField } from "../../collections/resolveBoundCollection";
import {
  resolveFieldRoles,
  type CollectionDataSource,
} from "../../collections/resolveCollectionItems";
import {
  viewMatchedRow,
  viewRunReferences,
  viewTargetMatch,
} from "../../collections/view/evaluate";
import {
  collectionTitleFieldOf,
  fieldOptionOfText,
  fieldOptionsOf,
} from "../../collections/fieldMeaning";
import { fieldReferenceOf } from "../../collections/fieldReference";
import { fieldOptionLabelText } from "../document/fieldMeaningValues";
import {
  readScheduleInstant,
  readScheduleSpan,
} from "../../collections/scheduleSpan";
import type { CatalogPreviewSession } from "./catalogPreviewSession";
import type { DelegatedDomInput } from "./delegatedDom.runtime";
import type { CalendarEventRow } from "./eventCalendarSource";
import { newUuid } from "../../utils/uuid";
import {
  judgeScheduleWrite,
  scheduleFieldName,
  type ScheduleRefusal,
} from "./scheduleWriteRules";

export type ScheduleSession = Pick<
  CatalogPreviewSession,
  | "append"
  | "updateMany"
  | "remove"
  | "itemByStoreKey"
  | "collections"
  | "collectionItems"
  | "shownSources"
> & {
  readonly subscribe?: CatalogPreviewSession["subscribe"];
  readonly tables?: Pick<
    CatalogPreviewSession["tables"],
    "setTableState" | "tableState" | "tableFieldMap" | "subscribeTimelineView"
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
  // (ADR-351 Decision 5 — a Gantt writes the hierarchy its Table shows now, not the binding's.)
  const shown =
    component === "Gantt" && owner
      ? input.schedule?.tables?.tableFieldMap(owner.id)
      : undefined;
  const parentId = boundParentRef(shown)?.replace(/^data:field:/, "");
  return scheduleFieldAccess(
    parentId
      ? { ...binding, fieldMap: { ...binding.fieldMap, parentId } }
      : binding,
    collection,
    component,
  );
}

export function scheduleFieldAccess(
  binding: NonNullable<ReturnType<typeof catalogBindingValue>>,
  collection:
    | {
        schema?: readonly {
          id?: string;
          key: string;
          formula?: unknown;
          rollup?: unknown;
        }[];
        keyField?: string;
      }
    | undefined,
  component: "EventCalendar" | "Gantt",
) {
  if (!binding.collectionId) return;
  const roles = resolveDateAxisRoles(
    binding.fieldMap,
    collection?.schema,
    component,
  );
  const writable = (key?: string) => {
    if (!key) return false;
    // (ADR-152 — a field by its id or key through the one helper.)
    const field = resolveField(collection?.schema, key) ?? undefined;
    return (
      !!collection &&
      (!collection.schema?.length || !!field) &&
      !isDerivedField(field) &&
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
  const hierarchy =
    component === "Gantt"
      ? resolveFieldRoles(binding, collection?.schema, collection?.keyField)
      : undefined;
  return {
    collectionId: binding.collectionId,
    roles,
    hierarchy,
    writable,
    datesWritable,
  };
}

/** A resource field's values by their shown names — a reference's target rows, a field's choices. */
export interface ScheduleResourceNames {
  /** A stored value's name (the value's own text when it has none). */
  nameOf(value: unknown): string;
  /**
   * The value a name writes. Refused = the text names no one row of the reference (none has the name
   * · the key, or several do) or no choice: a save would store a value that points at nothing.
   */
  valueOf(
    name: string,
  ): { readonly value: unknown } | { readonly refused: ScheduleRefusal };
}

/** The names shown rows carry, by their stored resource. */
const shownResourceNames = (rows: readonly CalendarEventRow[]) =>
  new Map(
    rows.flatMap((row) =>
      row.resourceLabel
        ? [[String(row.resource ?? ""), row.resourceLabel] as const]
        : [],
    ),
  );

/**
 * A row edited here (no collection to read again) with the name its resource has now — the other
 * rows' (it kept the name of the resource it left).
 */
export function withShownResourceName(
  row: CalendarEventRow,
  rows: readonly CalendarEventRow[],
): CalendarEventRow {
  const { resourceLabel: _left, ...rest } = row;
  const name = shownResourceNames(rows).get(String(row.resource ?? ""));
  return name ? { ...rest, resourceLabel: name } : rest;
}

export function scheduleResourceNames(
  /** The collections as the calendar's rows are read (`itemSources` — loaded · edited rows too). */
  collections: readonly CollectionDataSource[] | undefined,
  access: ReturnType<typeof scheduleBinding>,
  /** The events drawn — the names when the calendar itself is not bound (its event items are). */
  rows: readonly CalendarEventRow[],
): ScheduleResourceNames {
  const text = (value: unknown) => String(value ?? "");
  if (!access) {
    const names = shownResourceNames(rows);
    return {
      nameOf: (value) => names.get(text(value)) ?? text(value),
      valueOf(name) {
        const named = [...names].filter(([, shown]) => shown === name);
        return { value: named.length === 1 ? named[0]![0] : name };
      },
    };
  }
  const resource = access.roles?.resource;
  const field =
    resource === undefined
      ? undefined
      : resolveField(
          collections?.find((c) => c.id === access.collectionId)?.schema,
          resource,
        );
  const options = (field && fieldOptionsOf(field)?.options) ?? [];
  if (field && options.length)
    return {
      nameOf(value) {
        const option = options.find((one) => one.value === value);
        return option ? fieldOptionLabelText(option) : text(value);
      },
      valueOf(name) {
        // (The write judges the choice — `judgeScheduleWrite`.)
        const match = fieldOptionOfText(field, name);
        return { value: "option" in match ? match.option.value : name };
      },
    };
  const asTyped: ScheduleResourceNames = {
    nameOf: text,
    valueOf: (name) => ({ value: name }),
  };
  const reference = field ? fieldReferenceOf(field) : undefined;
  const source = collections?.find(
    (c) => c.id === reference?.collectionId.replace(/^data:collection:/, ""),
  );
  if (!field || !reference || !source) return asTyped;
  const target = viewRunReferences(collections!)(reference.collectionId);
  const title = collectionTitleFieldOf(source, reference.keyField)?.key;
  const key = resolveField(source.schema, reference.keyField)?.key;
  const match = target && viewTargetMatch(target, reference.keyField);
  if (!target || !title || !key || !match) return asTyped;
  const cell = (row: unknown, name: string) =>
    (row as Readonly<Record<string, unknown>> | undefined)?.[name];
  const titleOf = (row: unknown) => text(cell(row, title));
  return {
    nameOf: (value) => titleOf(viewMatchedRow(match(value))) || text(value),
    valueOf(name) {
      if (!name) return { value: name };
      const named = target.rows.filter((row) => titleOf(row) === name);
      // (A key two rows hold points at neither.)
      const row =
        named.length === 1
          ? viewMatchedRow(match(cell(named[0], key)))
          : named.length
            ? undefined
            : viewMatchedRow(match(name));
      if (row !== undefined) return { value: cell(row, key) };
      // (Rows not all here: the key may be one that has not come.)
      return !named.length && (target.loaded === false || target.partial)
        ? { value: name }
        : {
            refused: {
              code: named.length ? "ambiguous" : "unknown",
              field: scheduleFieldName(field),
            },
          };
    },
  };
}

/** The binding is still the one a form opened with — a save never writes into another row's fields. */
export const sameScheduleBinding = (
  a: ReturnType<typeof scheduleBinding>,
  b: ReturnType<typeof scheduleBinding>,
) =>
  a?.collectionId === b?.collectionId &&
  JSON.stringify(a?.roles) === JSON.stringify(b?.roles);

/**
 * ADR-336 Phase 4 (F12) — the schedule roots' one write: a row updated (`updateMany`) or a row added
 * (`append` — a new event, a Gantt series' exception row), atomic — every field or none (HC7). One
 * of the two, never both in turn. What a root checks before (the binding opened · its fields'
 * access · its period's rule) and what it builds (the fields) stay the root's.
 */
export type ScheduleWrite =
  | {
      readonly kind: "update";
      readonly storeKey: string;
      readonly fields: Record<string, unknown>;
    }
  | { readonly kind: "append"; readonly fields: Record<string, unknown> };

export interface ScheduleWriteCheck {
  readonly timeZone: string;
  /** Fields a new event's form asks for and was given nothing. */
  readonly asked?: readonly string[];
  readonly series?: { readonly field?: string; readonly itemKey?: string };
  /** The row a new exception starts from, by its store key. */
  readonly from?: string;
  /** The field that holds a row's children (nested rows). */
  readonly children?: string;
  /** The rows drawn, by their store keys: a view the server answered has rows of its own. */
  readonly shown?: readonly (string | undefined)[];
  /** Told why the fields' own rules refuse the write (nothing = another reason). */
  readonly onRefused?: (refusal: ScheduleRefusal) => void;
}

/** Every row that is here: the collection's, each level of a tree, and the ones only a view has. */
function writtenAgainst(
  session: Pick<ScheduleSession, "collectionItems" | "itemByStoreKey">,
  collectionId: string,
  collection: CollectionDataSource,
  children: string | undefined,
  shown: ScheduleWriteCheck["shown"] = [],
): readonly unknown[] {
  const dataKey = collectionRowKeyOf(collection);
  const rows: Record<string, unknown>[] = [];
  const keys = new Set<string>();
  const visit = (level: readonly unknown[]) => {
    for (const item of level) {
      if (!item || typeof item !== "object") continue;
      const row = item as Record<string, unknown>;
      rows.push(row);
      keys.add(String(storeKeyOf(row) ?? dataKey(row)));
      const below = children ? row[children] : undefined;
      if (Array.isArray(below)) visit(below);
    }
  };
  visit(session.collectionItems(collectionId));
  for (const key of new Set(shown)) {
    if (key === undefined || keys.has(key)) continue;
    const row = session.itemByStoreKey(collectionId, key);
    if (row) rows.push(row as Record<string, unknown>);
  }
  return rows;
}

export function commitScheduleWrite(
  session: Pick<
    ScheduleSession,
    | "append"
    | "updateMany"
    | "collections"
    | "collectionItems"
    | "itemByStoreKey"
  >,
  collectionId: string,
  request: ScheduleWrite,
  { onRefused, from, children, shown, ...check }: ScheduleWriteCheck,
): { ok: boolean; key?: string } {
  const collection = session.collections.find((c) => c.id === collectionId);
  const storeKey = request.kind === "update" ? request.storeKey : undefined;
  const row = storeKey ?? from;
  const judged = collection
    ? judgeScheduleWrite({
        ...check,
        collection,
        rows: writtenAgainst(
          session,
          collectionId,
          collection,
          children,
          shown,
        ),
        fields: request.fields,
        before:
          row === undefined
            ? undefined
            : session.itemByStoreKey(collectionId, row),
        storeKey,
      })
    : { fields: request.fields };
  if ("refused" in judged) {
    onRefused?.(judged.refused);
    return { ok: false };
  }
  const write = { ...request, fields: judged.fields };
  if (write.kind === "append") {
    const result = session.append(collectionId, write.fields, undefined, {
      atomic: true,
    });
    return { ok: result.ok, key: result.key };
  }
  return {
    ok: session.updateMany(
      collectionId,
      [{ key: write.storeKey, fields: write.fields }],
      { atomic: true, storeKeys: true },
    ).ok,
  };
}

/**
 * A draft's date text as the row stores it: a date-only value as its text, a time as the instant's
 * ISO text (`instant` — a pointer's exact instant, else the text read in the zone). Unreadable →
 * undefined.
 */
export function scheduleStoredValue(
  text: string,
  zone: string,
  dateOnly: boolean,
  instant?: number,
): string | undefined {
  if (dateOnly) return text;
  const at = instant ?? readScheduleInstant(text, zone)?.instant;
  return at === undefined || !Number.isFinite(at)
    ? undefined
    : new Date(at).toISOString();
}

/** 저장 직전에 현재 그래프와 schema를 다시 읽는다. 폼을 열어 둔 사이 연결이 바뀌어도 다른 행에 쓰지 않는다. */
export function writeSchedule(
  input: DelegatedDomInput,
  target: ScheduleTarget,
  draft: ScheduleDraft,
  zone: string,
  slot: number,
  openedBinding: ReturnType<typeof scheduleBinding>,
  local: (row: CalendarEventRow) => void,
  onRefused?: (refusal: ScheduleRefusal) => void,
  /** The events drawn. */
  shown: readonly CalendarEventRow[] = [],
) {
  const current = scheduleBinding(input);
  const owner = input.root.domInputs.get(input.node.id);
  if (
    !owner ||
    owner.props.isReadOnly ||
    !sameScheduleBinding(current, openedBinding)
  )
    return false;
  // 열린 폼에서 바뀐 필드만 최신 행에 적용한다. When도 실제 저장한 기간을 받는다.
  if (current && target.row) {
    const roles = current.roles;
    const { storeKey } = target.row;
    if (!roles?.start || storeKey === undefined) return false;
    const row = input.schedule?.itemByStoreKey(current.collectionId, storeKey);
    if (!row) return false;
    const latest = editScheduleTarget(
      {
        ...target.row,
        start: row[roles.start],
        end: roles.end ? row[roles.end] : target.row.end,
        allDay: roles.allDay ? row[roles.allDay] : target.row.allDay,
        label:
          roles.title && roles.title in row
            ? String(row[roles.title] ?? "")
            : target.row.label,
        resource:
          roles.resource && roles.resource in row
            ? row[roles.resource]
            : target.row.resource,
      },
      zone,
      slot,
    );
    if (!latest) return false;
    const before = target.draft;
    const now = latest.draft;
    draft = {
      label: draft.label === before.label ? now.label : draft.label,
      resource:
        draft.resource === before.resource ? now.resource : draft.resource,
      allDay: draft.allDay === before.allDay ? now.allDay : draft.allDay,
      start: draft.start === before.start ? now.start : draft.start,
      end: draft.end === before.end ? now.end : draft.end,
    };
    target = latest;
  }
  const periodChanged =
    !target.row ||
    target.draft.start !== draft.start ||
    target.draft.end !== draft.end ||
    target.draft.allDay !== draft.allDay;
  function stored(key: "start" | "end") {
    if (
      target.row &&
      target.draft[key] === draft[key] &&
      target.draft.allDay === draft.allDay
    )
      return target.row[key];
    const read = readScheduleInstant(draft[key], zone);
    return read
      ? scheduleStoredValue(draft[key], zone, draft.allDay, read.instant)
      : undefined;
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
    const key = target.row?.key ?? newUuid();
    local({
      ...target.row,
      ...draft,
      key,
      start: startValue,
      end: endValue,
    });
    return { key, draft };
  }
  const { roles, writable, collectionId } = current;
  if (!input.schedule || !roles?.start || !current.datesWritable) return false;
  const fields: Record<string, unknown> = {};
  const check: ScheduleWriteCheck = {
    timeZone: zone,
    asked: [roles.title, roles.resource].filter(
      (field): field is string => !target.row && writable(field),
    ),
    shown: shown.map((row) => row.storeKey),
    onRefused,
  };
  if (periodChanged) {
    fields[roles.start] = startValue;
    if (roles.end && endValue != null) fields[roles.end] = endValue;
  }
  for (const [field, prop] of [
    [roles.title, "label"],
    [roles.allDay, "allDay"],
    [roles.resource, "resource"],
  ] as const) {
    const value = draft[prop];
    if (
      !field ||
      value === undefined ||
      (target.row && target.draft[prop] === value)
    )
      continue;
    if (writable(field)) fields[field] = value;
    else if (target.row) return false;
  }
  if (!target.row) {
    const result = commitScheduleWrite(
      input.schedule,
      collectionId,
      { kind: "append", fields },
      check,
    );
    return result.ok && result.key ? { key: result.key, draft } : undefined;
  }
  if (target.row.storeKey === undefined) return false;
  const key = target.row.collectionKey ?? target.row.key;
  if (!Object.keys(fields).length) return { key, draft, unchanged: true };
  return (
    commitScheduleWrite(
      input.schedule,
      collectionId,
      { kind: "update", storeKey: target.row.storeKey, fields },
      check,
    ).ok && { key, draft }
  );
}
