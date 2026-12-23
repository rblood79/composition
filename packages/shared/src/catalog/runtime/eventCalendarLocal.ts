import { bindsHierarchy } from "../../collections/hierarchy";
import { isDerivedField } from "../../collections/derivedField";
import { storeKeyOf } from "./collectionStoreKeys";
import {
  fieldOptionsOf,
  scheduleColorOf,
} from "../../collections/fieldMeaning";
import { resolveField } from "../../collections/resolveBoundCollection";
import {
  getItemKey,
  getItemLabel,
  resolveFieldRoles,
  type CollectionDataSource,
} from "../../collections/resolveCollectionItems";
import { resolveDateAxisRoles } from "../../collections/dateAxisRoles";
import {
  readScheduleSpan,
  scheduleSpanOverlaps,
  type ScheduleSpanResult,
  type ScheduleSpanRefusal,
} from "../../collections/scheduleSpan";
import { applyCalendarRow } from "../resolution/resolver";
import type { NodeEntry, NodeId } from "../document/types";
import { catalogBindingValue, catalogBoundRows } from "./dataBinding";
import type { CatalogCompositionRoot } from "./compositionRoot";
import type { CalendarEventRow } from "./eventCalendarSource";
import {
  SCHEDULE_QUERY_MARGIN_DAYS,
  scheduleDefaultLengthDays,
  scheduleShiftDay,
  scheduleWindowInstants,
  type ScheduleWindowDays,
  type ScheduleWindowRow,
} from "./scheduleWindowQuery";

interface IndexedEvent {
  source: unknown;
  row: CalendarEventRow;
  first?: string;
  last?: string;
  span?: ScheduleSpanResult;
  zone?: string;
  duration?: number;
}

// ISO 문자열의 날짜는 시간대 변환 전에 최대 이틀 차이 난다. 다른 입력은 정밀 판독에 맡긴다.
function isoPrefix(value: unknown) {
  return typeof value === "string" && /^\d{4}-\d\d-\d\d(?:$|T)/.test(value)
    ? value.slice(0, 10)
    : undefined;
}

export class LocalCalendarRows {
  constructor(
    readonly items: readonly unknown[],
    readonly signature: string,
    readonly entries: ReadonlyMap<string, IndexedEvent>,
  ) {}

  inWindow(window: ScheduleWindowDays, timeZone: string, duration: number) {
    const earliest = scheduleShiftDay(window.from, -SCHEDULE_QUERY_MARGIN_DAYS);
    const latest = scheduleShiftDay(window.until, SCHEDULE_QUERY_MARGIN_DAYS);
    const openStart = scheduleShiftDay(
      earliest,
      -scheduleDefaultLengthDays(duration),
    );
    const instants = scheduleWindowInstants(window, timeZone);
    const rows: ScheduleWindowRow<CalendarEventRow>[] = [];
    const refused: Partial<Record<ScheduleSpanRefusal, number>> = {};
    for (const entry of this.entries.values()) {
      if (entry.first && entry.first > latest) continue;
      if (entry.last && entry.last < earliest) continue;
      if (entry.row.end == null && entry.first && entry.first < openStart)
        continue;
      if (
        !entry.span ||
        entry.zone !== timeZone ||
        entry.duration !== duration
      ) {
        entry.span = readScheduleSpan(entry.row, {
          timeZone,
          defaultDurationMinutes: duration,
        });
        entry.zone = timeZone;
        entry.duration = duration;
      }
      const read = entry.span;
      if (!read.ok) refused[read.reason] = (refused[read.reason] ?? 0) + 1;
      else if (scheduleSpanOverlaps(read.span, instants))
        rows.push({ row: entry.row, span: read.span });
    }
    return { rows, refused };
  }
}

// 같은 문서의 여러 인스턴스는 각자 기간을 읽는다. 문서에서 삭제된 소유자는 색인과 함께 수거된다.
const local = new WeakMap<
  CatalogCompositionRoot,
  WeakMap<NodeEntry, Map<string, LocalCalendarRows>>
>();
function ownerOf(root: CatalogCompositionRoot, id: string) {
  const record = root.domInputs.get(id);
  const owner =
    record && root.runtime.graph.getEntry(record.sourceId as NodeId);
  return owner?.kind === "node" ? owner : undefined;
}
export function localCalendarRows(root: CatalogCompositionRoot, id: string) {
  const owner = ownerOf(root, id);
  return owner && local.get(root)?.get(owner)?.get(id);
}
export function forgetLocalCalendar(root: CatalogCompositionRoot, id: string) {
  const owner = ownerOf(root, id);
  if (owner) local.get(root)?.get(owner)?.delete(id);
}

/** 로컬 원본 하나를 반복하는 일정 행은 날짜 격자가 직접 읽는다. 별도 repeat 바인딩과 사용자 템플릿은 resolver가 읽는다. */
export function bindLocalCalendar(
  root: CatalogCompositionRoot,
  id: string,
  ref: Parameters<typeof catalogBoundRows>[0],
  collection: CollectionDataSource,
  items: readonly unknown[],
  sources: () => readonly CollectionDataSource[],
) {
  const graph = root.runtime.graph;
  const node = ownerOf(root, id);
  if (!node) return false;
  const children = [
    ...node.children,
    ...node.descendantOverrides.flatMap((o) =>
      o.kind === "fillSlot" ? o.childIds : [],
    ),
  ];
  const samples = children
    .map((key) => graph.getEntry(key))
    .filter((n) => n?.kind === "node" && n.repeat);
  const sample = samples[0];
  if (
    sample?.kind !== "node" ||
    samples.length !== 1 ||
    sample.definitionId !== "lib:definition:type-EventCalendarEvent" ||
    sample.binding ||
    sample.children.length ||
    sample.descendantOverrides.length ||
    Object.values(sample.props).some(
      (w) =>
        w.kind === "set" &&
        typeof w.value === "string" &&
        w.value.includes("{{"),
    ) ||
    sample.enabled === false ||
    sample.presentWhen ||
    sample.presentWith ||
    sample.showWhen ||
    sample.responsive ||
    sample.visibility ||
    sample.stateRules
  )
    return false;

  const binding = catalogBindingValue(ref)!;
  const roles = resolveFieldRoles(
    binding,
    collection.schema,
    collection.keyField,
  );
  const axis = resolveDateAxisRoles(
    binding.fieldMap,
    collection.schema,
    "EventCalendar",
  );
  if (!axis?.start) return false;
  const templates = Object.fromEntries(
    Object.entries(sample.props).flatMap(([key, w]) =>
      w.kind === "set" && typeof w.value === "string" && w.value.includes("{")
        ? [[key, w.value]]
        : [],
    ),
  );
  const colorField =
    axis.color !== undefined
      ? (resolveField(collection.schema, axis.color) ?? undefined)
      : undefined;
  const signature = JSON.stringify([
    ref.collectionId,
    roles,
    axis,
    sample.id,
    templates,
    // (ADR-341 — the color field's choices color the events: a choice edit is a new reading.)
    fieldOptionsOf(colorField)?.options,
  ]);
  let owners = local.get(root);
  if (!owners) local.set(root, (owners = new WeakMap()));
  let calendars = owners.get(node);
  if (!calendars) owners.set(node, (calendars = new Map()));
  const old = calendars.get(id);
  // 식·계산 필드·관계는 일반 Collection 판독기가 현재 참조 데이터까지 해석한다.
  const projected =
    Object.keys(templates).length ||
    ref.query ||
    ref.key !== undefined ||
    bindsHierarchy(ref.fieldMap) ||
    ref.fieldMap.children ||
    collection.schema?.some((f) => isDerivedField(f));
  if (!projected && old?.items === items && old.signature === signature)
    return true;
  const previous = old?.signature === signature ? old.entries : undefined;
  const entries = new Map<string, IndexedEvent>();
  const keep = (
    key: string,
    source: unknown,
    storeKey: string | undefined,
    fields: Readonly<Record<string, unknown>>,
  ) => {
    const { label, start, end, allDay, color, resource } = fields;
    const old = previous?.get(key);
    const text = String(label ?? key);
    const tone = typeof color === "string" ? color : undefined;
    const before = old?.row;
    // Collection 저장소가 편집 이력이 있는 행의 객체를 다시 만들더라도 같은 일정의 기간 판독을 재사용한다.
    if (
      old &&
      before &&
      before.storeKey === storeKey &&
      before.start === start &&
      before.end === end &&
      before.label === text &&
      before.allDay === allDay &&
      before.color === tone &&
      before.resource === resource
    ) {
      entries.set(key, old.source === source ? old : { ...old, source });
      return;
    }
    const row: CalendarEventRow = {
      key: JSON.stringify([sample.id, key]),
      collectionKey: key,
      storeKey,
      label: text,
      start,
      end,
      allDay,
      color: tone,
      resource,
    };
    entries.set(key, {
      source,
      row,
      first: isoPrefix(start),
      last: isoPrefix(end),
    });
  };
  if (projected) {
    const bound = catalogBoundRows(
      ref,
      sources(),
      "items",
      Number.MAX_SAFE_INTEGER,
    );
    if (!bound) return false;
    for (const row of bound) {
      const props: Record<string, unknown> = { ...templates };
      applyCalendarRow(props, row);
      keep(row.key, row.values, row.scheduleStoreKey, props);
    }
  } else {
    for (const [i, value] of items.entries()) {
      let key = getItemKey(value, i, roles);
      while (entries.has(key)) key += "~" + i;
      const old = previous?.get(key);
      if (old && old.source === value) {
        entries.set(key, old);
        continue;
      }
      const item =
        value && typeof value === "object"
          ? (value as Record<string, unknown>)
          : undefined;
      const read = (field?: string) =>
        field === undefined ? undefined : item?.[field];
      keep(key, value, item && storeKeyOf(item), {
        label: read(axis.title) ?? getItemLabel(value, key, i),
        start: read(axis.start),
        end: read(axis.end),
        allDay: read(axis.allDay),
        // (ADR-341 — a choice color role reads its choice's Badge variant, as the bound rows do.)
        color: scheduleColorOf(colorField, read(axis.color)),
        resource: read(axis.resource),
      });
    }
  }
  calendars.set(id, new LocalCalendarRows(items, signature, entries));
  return true;
}
