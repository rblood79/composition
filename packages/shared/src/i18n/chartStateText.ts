/**
 * ADR-352 Phase 7 — 차트가 그림 대신 적는 글자 (연결 전 · 빈 결과 · 설정 오류). scene 은 영어 상수를 싣고, 그리는 쪽이 읽는 사람의
 * 말로 바꾼다 — DOM 은 방문자의 locale (`ChartStateText`), Canvas 는 문서의 언어다.
 */
import {
  CHART_INVALID_SETTINGS_TEXT,
  CHART_NO_DATA_TEXT,
  CHART_UNCONNECTED_TEXT,
} from "@composition/rendering";
import { COMPONENT_STRINGS } from "./componentStrings";

const KEYS = {
  [CHART_NO_DATA_TEXT]: "chartNoData",
  [CHART_UNCONNECTED_TEXT]: "chartUnconnected",
  [CHART_INVALID_SETTINGS_TEXT]: "chartInvalid",
} as const;

/** 문구가 있는 언어 — 없는 언어는 영어다. */
export const componentLocaleOf = (locale: string | undefined) =>
  /^ko\b/i.test(locale ?? "") ? ("ko-KR" as const) : ("en-US" as const);

/** 상태 글자가 아니면 (데이터 파일의 까닭 — 이미 옮긴 글자) 그대로다. */
export function chartStateText(text: string, locale?: string): string {
  const key = KEYS[text as keyof typeof KEYS];
  return key ? COMPONENT_STRINGS[componentLocaleOf(locale)][key] : text;
}
