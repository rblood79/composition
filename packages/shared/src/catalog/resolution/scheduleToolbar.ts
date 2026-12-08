/**
 * ADR-336 Phase 1 — 「a schedule root's header Toolbar」: one judgement and one record flag for the
 * Gantt's and the EventCalendar's toolbars (F3). The flag's value is the root type; the resolver
 * writes it with the toolbar's navigation name, size propagation reads it (`catalogSizedChildTypes`)
 * and the add-task trigger's size walk reads it.
 */
import {
  CATALOG_SCHEDULE_NAVIGATION_PROP,
  CATALOG_SCHEDULE_ROOT_TYPES,
} from "../document/sizePropagation";

export type ScheduleRootType = "Gantt" | "EventCalendar";

/** A definition name as a schedule root type (else undefined). */
export function scheduleRootTypeOf(name: string): ScheduleRootType | undefined {
  return CATALOG_SCHEDULE_ROOT_TYPES.has(name)
    ? (name as ScheduleRootType)
    : undefined;
}

/** The navigation name of each root's toolbar (RAC `Toolbar` `aria-label`), in the site's language. */
const NAMES: Readonly<Record<ScheduleRootType, readonly [string, string]>> = {
  Gantt: ["Gantt navigation", "간트 탐색"],
  EventCalendar: ["Calendar navigation", "달력 탐색"],
};

/** The props the resolver writes on a schedule root's header Toolbar. */
export function scheduleNavigationProps(
  root: ScheduleRootType,
  language?: string,
) {
  const [en, ko] = NAMES[root];
  return {
    [CATALOG_SCHEDULE_NAVIGATION_PROP]: root,
    "aria-label": language?.startsWith("ko") ? ko : en,
  };
}
