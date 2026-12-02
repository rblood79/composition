export {
  bindLocalCalendar,
  forgetLocalCalendar,
  localCalendarRows,
} from "./eventCalendarLocal";
import { catalogCompletePages, type CatalogQueryPage } from "./wholePages";
import type { DataBindingRef } from "../document/types";
import {
  catalogEventCalendarInput,
  catalogEventCalendarViewOf,
  catalogEventCalendarWindow,
  eventCalendarSlotMinutes,
} from "./eventCalendar";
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
  const input = catalogEventCalendarInput(
    owner.props,
    reference ?? owner.props.defaultDate,
    owner.props.locale || environmentLocale,
  );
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

type SchedulePage = CatalogQueryPage;

/** 서로 다른 기간의 응답을 섞지 않고 마지막 쪽까지 받은 뒤 한 번에 게시한다 (`catalogCompletePages`). */
export function completeSchedulePages(
  first: SchedulePage,
  cap: number,
  load: (cursor: string) => Promise<SchedulePage>,
  options?: { inferredNextPage?: boolean },
): Promise<SchedulePage> {
  return catalogCompletePages(first, cap, load, {
    ...options,
    what: "일정 조회",
  });
}
