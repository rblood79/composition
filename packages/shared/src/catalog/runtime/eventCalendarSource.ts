import { eventCalendarBinding } from "../bindings/EventCalendar.binding";
import type { CatalogConsumerNode } from "./compositionRoot";
import type { CatalogRecordLookup, CatalogTypeOf } from "./presence";
import { catalogGroupSelection } from "./groupSelection";
import {
  CATALOG_EVENT_CALENDAR_PERIODS,
  eventCalendarComposeView,
  type CatalogEventCalendarViewParts,
} from "./eventCalendar";

export interface CalendarEventRow {
  key: string;
  collectionKey?: string;
  storeKey?: string;
  label: string;
  start: unknown;
  end?: unknown;
  allDay?: unknown;
  color?: string;
  resource?: unknown;
  /** The resource's shown name (`CatalogBoundRow.scheduleResourceLabel`); none = its own text. */
  resourceLabel?: string;
}

export interface EventCalendarSource {
  props: Readonly<Record<string, unknown>>;
  rows: CalendarEventRow[];
  view: string;
  groupId?: string;
  locale?: string;
}

/**
 * 머리의 보기 Select 와 기간 제목은 프레임 · 머리 Toolbar · 기간의 Calendar 머리를 통해 달력에 속한다
 * (2026-12-08 — 머리줄이 Gantt 와 같은 RAC Toolbar). 다른 컴포넌트의 내부까지 읽지 않는다.
 */
export const SCHEDULE_HEADER_PASSES: ReadonlySet<string> = new Set([
  "frame",
  "Toolbar",
  "CalendarHeader",
  "CalendarMonth",
]);

/** The root a header part sits in, past the header's wrappers — when `isRoot` takes it. */
export function scheduleHeaderRootOf(
  node: CatalogConsumerNode,
  get: CatalogRecordLookup,
  typeOf: CatalogTypeOf,
  isRoot: (type: string) => boolean,
): CatalogConsumerNode | undefined {
  let parent = get(node.parentId);
  while (parent && SCHEDULE_HEADER_PASSES.has(typeOf(parent)))
    parent = get(parent.parentId);
  return parent && isRoot(typeOf(parent)) ? parent : undefined;
}
export function* eventCalendarParts(
  owner: CatalogConsumerNode,
  get: CatalogRecordLookup,
  typeOf: CatalogTypeOf,
): Generator<CatalogConsumerNode> {
  for (const id of owner.children) {
    const child = get(id);
    if (!child) continue;
    const type = typeOf(child);
    if (child.hidden && type !== "EventCalendarEvent") continue;
    yield child;
    if (SCHEDULE_HEADER_PASSES.has(type))
      yield* eventCalendarParts(child, get, typeOf);
  }
}

/** 달력 부품의 달력 — 머리의 묶음을 건너 (`eventCalendarParts` 의 역방향). */
export function eventCalendarOwnerOf(
  node: CatalogConsumerNode,
  get: CatalogRecordLookup,
  typeOf: CatalogTypeOf,
): CatalogConsumerNode | undefined {
  return scheduleHeaderRootOf(
    node,
    get,
    typeOf,
    (type) => type === "EventCalendar",
  );
}

/**
 * 달력의 보기 = 머리의 세 컨트롤 (사용자 결정 2026-12-08): 기간 Select (`slot="view"` — Month · Week · Day ·
 * Several days), 표시 전환 ToggleButtonGroup (`slot="display"` — 격자 · 목록), 「Resources」 ToggleButton
 * (`slot="resources"` — 하루를 자원별 열로). 각자의 값 (실행 중이면 실행 값) 을 합친 보기 하나를 낸다
 * (`eventCalendarComposeView`). 기간 조회는 일정 행을 읽지 않는다.
 */
export function eventCalendarSelectedView(
  owner: CatalogConsumerNode,
  get: CatalogRecordLookup,
  typeOf: CatalogTypeOf,
  read?: (id: string) => Readonly<Record<string, unknown>> | undefined,
) {
  let groupId: string | undefined;
  let displayId: string | undefined;
  let resourcesId: string | undefined;
  let period: string | undefined;
  let list = false;
  let resources = false;
  for (const part of eventCalendarParts(owner, get, typeOf)) {
    const type = typeOf(part);
    const slot = part.props.slot;
    if (type === "Select" && slot === "view" && groupId === undefined) {
      groupId = part.id;
      const running = read?.(part.id)?.value;
      const keys =
        typeof running === "string"
          ? [running]
          : catalogGroupSelection(part, get, typeOf);
      if (Array.isArray(keys) && typeof keys[0] === "string") period = keys[0];
    } else if (
      type === "ToggleButtonGroup" &&
      slot === "display" &&
      displayId === undefined
    ) {
      displayId = part.id;
      const running = read?.(part.id)?.selectedKeys;
      const keys = Array.isArray(running)
        ? running
        : catalogGroupSelection(part, get, typeOf);
      list = Array.isArray(keys) && keys.includes("list");
    } else if (
      type === "ToggleButton" &&
      slot === "resources" &&
      resourcesId === undefined
    ) {
      resourcesId = part.id;
      const running = read?.(part.id)?.isSelected;
      resources =
        typeof running === "boolean"
          ? running
          : part.props.isSelected === true ||
            part.props.defaultSelected === true;
    }
  }
  const parts: CatalogEventCalendarViewParts = {
    period:
      CATALOG_EVENT_CALENDAR_PERIODS.find((key) => key === period) ?? "month",
    list,
    resources,
  };
  return {
    groupId,
    displayId,
    resourcesId,
    parts,
    view: eventCalendarComposeView(parts),
  };
}

export function eventCalendarSource(
  owner: CatalogConsumerNode,
  get: CatalogRecordLookup,
  typeOf: CatalogTypeOf,
  locale?: string,
): EventCalendarSource {
  const rows: CalendarEventRow[] = [];
  for (const node of eventCalendarParts(owner, get, typeOf)) {
    if (typeOf(node) !== "EventCalendarEvent") continue;
    const { start, end, allDay, label, color, resource } = node.props;
    rows.push({
      key: node.id,
      collectionKey:
        typeof node.props.id === "string" ? node.props.id : undefined,
      storeKey:
        typeof node.props.catalogScheduleStoreKey === "string"
          ? node.props.catalogScheduleStoreKey
          : undefined,
      label: String(label ?? ""),
      start,
      end,
      allDay,
      resource,
      ...(typeof node.props.catalogScheduleResourceLabel === "string"
        ? { resourceLabel: node.props.catalogScheduleResourceLabel }
        : {}),
      color: typeof color === "string" ? color : undefined,
    });
  }
  const props: Record<string, unknown> = {};
  for (const name of Object.keys(eventCalendarBinding.props.accepts))
    if (name !== "dataBinding") props[name] = owner.props[name];
  props.locale ||= locale;
  return {
    props,
    rows,
    ...eventCalendarSelectedView(owner, get, typeOf),
    locale,
  };
}
