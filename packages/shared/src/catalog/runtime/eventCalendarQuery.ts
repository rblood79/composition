export {
  bindLocalCalendar,
  forgetLocalCalendar,
  localCalendarRows,
} from "./eventCalendarLocal";
import type { DataBindingRef } from "../document/types";
import {
  catalogEventCalendarViewOf,
  catalogEventCalendarWindow,
  eventCalendarSlotMinutes,
} from "./eventCalendar";
import { resolveScheduleTimeZone } from "../../collections/scheduleSpan";
import {
  scheduleWindowConditions,
  scheduleWindowRequest,
  type ScheduleWindowService,
} from "./scheduleWindowQuery";
import type { CatalogConsumerNode } from "./compositionRoot";

export type ScheduleRuntimeReader = (
  id: string,
) => Readonly<Record<string, unknown>> | undefined;

/** 행을 읽기 전에 기준 기간만 계산한다. 일정 노드와 그 기하를 읽으면 조회가 자기 결과에 의존하게 된다. */
export function eventCalendarQuery(
  owner: CatalogConsumerNode,
  binding: DataBindingRef,
  service: ScheduleWindowService,
  view: string,
  environmentLocale?: string,
  reference?: unknown,
) {
  const { start, end } = binding.fieldMap;
  if (!start) return undefined;
  const input = {
    referenceDate: reference ?? owner.props.defaultDate,
    timeZone: resolveScheduleTimeZone(owner.props.timeZone),
    firstDayOfWeek: owner.props.firstDayOfWeek,
    calendarSystem: owner.props.calendarSystem,
    daysInView: owner.props.daysInView,
    locale: owner.props.locale || environmentLocale,
  };
  const window = catalogEventCalendarWindow(
    input,
    catalogEventCalendarViewOf(view),
  );
  return {
    window,
    request: scheduleWindowRequest(service, !!end),
    where: scheduleWindowConditions(
      { start, end },
      window,
      eventCalendarSlotMinutes(owner.props.slotDuration),
    ),
  };
}

type Period = NonNullable<ReturnType<typeof eventCalendarQuery>>;
const deliveredWindows = new WeakMap<object, Map<string, Period["window"]>>();

/** 현재 root가 실제로 읽은 로컬 기간만 재사용한다. */
export function rememberLocalWindow(root: object, id: string, period: Period) {
  let windows = deliveredWindows.get(root);
  if (!windows) deliveredWindows.set(root, (windows = new Map()));
  if (period.request === "here") windows.set(id, period.window);
  else windows.delete(id);
}

export function localWindowCovers(
  root: object,
  id: string,
  period: Period | undefined,
) {
  const old = deliveredWindows.get(root)?.get(id);
  return (
    !!old &&
    period?.request === "here" &&
    old.from <= period.window.from &&
    old.until >= period.window.until
  );
}

type SchedulePage = { items: unknown; cursor?: string; total?: number };

/** 서로 다른 기간의 응답을 섞지 않고 마지막 쪽까지 받은 뒤 한 번에 게시한다. */
export async function completeSchedulePages(
  first: SchedulePage,
  cap: number,
  load: (cursor: string) => Promise<SchedulePage>,
): Promise<SchedulePage> {
  const cursors = new Set<string>();
  const rows: unknown[] = [];
  let page = first;
  let total = first.total;
  for (;;) {
    const items = Array.isArray(page.items)
      ? page.items
      : page.items == null
        ? []
        : [page.items];
    const count = rows.length + items.length;
    total = page.total ?? total;
    if (
      count > cap ||
      (total ?? 0) > cap ||
      (count === cap && page.cursor !== undefined)
    )
      throw new Error(`일정 조회가 ${cap}행을 초과했습니다.`);
    rows.push(...items);
    if (page.cursor === undefined) {
      if (total !== undefined && rows.length < total)
        throw new Error("일정 조회가 모든 행을 반환하지 않았습니다.");
      return { items: rows, total };
    }
    if (cursors.has(page.cursor) || (!items.length && cursors.size > 0))
      throw new Error("일정 조회의 다음 쪽이 진행되지 않습니다.");
    cursors.add(page.cursor);
    page = await load(page.cursor);
  }
}
