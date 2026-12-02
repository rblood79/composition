import { eventCalendarBinding } from "../bindings/EventCalendar.binding";
import type { CatalogConsumerNode } from "./compositionRoot";
import type { CatalogRecordLookup, CatalogTypeOf } from "./presence";
import { catalogGroupSelection } from "./groupSelection";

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
}

export interface EventCalendarSource {
  props: Readonly<Record<string, unknown>>;
  rows: CalendarEventRow[];
  view: string;
  groupId?: string;
  locale?: string;
}

/** 머리의 선택 그룹과 제목은 프레임을 통해 달력에 속한다. 다른 컴포넌트의 내부까지 읽지 않는다. */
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
    if (type === "frame") yield* eventCalendarParts(child, get, typeOf);
  }
}

/** 머리에서 그룹을 찾으면 반복을 멈춘다. 기간 조회는 일정 행을 읽지 않는다. */
export function eventCalendarSelectedView(
  owner: CatalogConsumerNode,
  get: CatalogRecordLookup,
  typeOf: CatalogTypeOf,
  read?: (id: string) => Readonly<Record<string, unknown>> | undefined,
) {
  for (const group of eventCalendarParts(owner, get, typeOf)) {
    if (typeOf(group) !== "ToggleButtonGroup" || group.props.slot !== "view")
      continue;
    const keys =
      read?.(group.id)?.selectedKeys ??
      catalogGroupSelection(group, get, typeOf);
    return {
      groupId: group.id,
      view:
        Array.isArray(keys) && typeof keys[0] === "string" ? keys[0] : "month",
    };
  }
  return { view: "month" };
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
