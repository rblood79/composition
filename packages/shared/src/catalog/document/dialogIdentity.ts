import { GANTT_NAV_TEMPLATE } from "./ganttIdentity";

/**
 * ADR-332 열린 대화상자 원본의 정체. 의존이 없는 상수만 둔다 —
 * resolver 와 runtime 이 template 모듈 (`*Origins.ts`) 을 불러오지 않고 읽는다.
 */
export const COLUMN_FILTER_DEFINITION = "lib:definition:column-filter";
export const COLUMN_FILTER_TEMPLATE = "lib:template:column-filter";
export const EVENT_EDITOR_DEFINITION = "lib:definition:origin-event-editor";
export const EVENT_EDITOR_TEMPLATE = "lib:template:component-event-editor";
export const EVENT_DAY_LIST_DEFINITION = "lib:definition:origin-event-day-list";
export const GANTT_EDITOR_DEFINITION = "lib:definition:gantt-task-editor";
export const GANTT_EDITOR_TEMPLATE = "lib:template:gantt-task-editor";
export const GANTT_CREATE_TEMPLATE = `${GANTT_NAV_TEMPLATE}__create` as const;
export const GANTT_CREATE_MODAL_TEMPLATE =
  `${GANTT_CREATE_TEMPLATE}__modal` as const;
