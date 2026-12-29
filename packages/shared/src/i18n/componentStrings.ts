/**
 * 공유 컴포넌트가 스스로 그리는 상태 문구 (ADR-200 후속).
 *
 * 이 문구들은 **빌더 크롬이 아니다** — 로딩·오류·빈 상태는 컴포넌트가 직접 그리고,
 * 그대로 사용자가 배포한 페이지에 실려 나간다. 그래서 언어를 고르는 주체가 다르다:
 *
 * - 배포된 페이지: 그 페이지를 **보는 사람**의 locale (브라우저)
 * - 빌더 Preview: 편집 중인 **작성자**가 고른 locale
 *
 * 두 경우를 하나로 다루는 방법이 RAC 의 ambient locale 이다. `useLocalizedStringFormatter`
 * 는 가장 가까운 `I18nProvider` 의 locale 을 쓰고, 없으면 브라우저 locale 로 떨어진다 —
 * Preview 는 root 에서 작성자 locale 로 provider 를 두고 (`preview/index.tsx`), publish 는
 * 아무것도 두지 않아 방문자 locale 이 그대로 쓰인다.
 *
 * 빌더 카탈로그(`apps/builder/src/i18n`)를 쓰지 않는 이유: 의존 방향이 반대다
 * (builder → shared). 사전을 여기 두면 publish 도 빌더를 끌어오지 않고 같은 문구를 쓴다.
 */
import { useMemo } from "react";
import { useLocalizedStringFormatter } from "@react-aria/i18n";

/**
 * 함수형 항목이 받는 변수 — `useLocalizedStringFormatter` 가 넘기는 형태 그대로다
 * (넘기지 않고 부를 수도 있어 `undefined` 를 포함한다).
 */
type StringVariables = Record<string, string | number | boolean> | undefined;

/**
 * 등재 항목. **인터페이스로 두는 것이 요점이다** — 두 locale 이 같은 키를 갖는지
 * 타입이 강제한다 (한쪽에만 넣으면 그 locale 에서 키가 그대로 화면에 나온다).
 */
interface ComponentStringTable {
  loadingData: string;
  loadingDataPlain: string;
  loading: string;
  loadingPlain: string;
  loadingLabel: string;
  error: string;
  errorLabel: string;
  errorWithMessage: (args: StringVariables) => string;
  loadFailed: string;
  /** 부품 파일 (chunk) 을 받지 못했다. */
  partLoadFailed: string;
  retry: string;
  emptyData: string;
  required: string;
  collectionValue: string;
  itemInfo: (args: StringVariables) => string;
  timeLabel: string;
  startTimeLabel: string;
  endTimeLabel: string;
  /** ADR-923 r20m2 — 보이는 글자가 없고 호출자 aria 도 없는 Menu trigger 의 접근성 이름 (속성만). */
  menuTriggerLabel: string;
  showPassword: string;
  hidePassword: string;
  tokenSuggestions: string;
  /** ADR-327 사용자 결정 2 — a Chart's rows short of its query's whole (the run screen's notice). */
  chartRowsRefused: string;
  chartRowsFailed: string;
  chartRowsLoading: string;
  chartRowsIncomplete: string;
  chartLegendMore: (args: StringVariables) => string;
  /** ADR-352 Phase 7 — 차트가 그림 대신 적는 글자 (`chartStateText`). */
  chartNoData: string;
  chartUnconnected: string;
  chartInvalid: string;
}

/** 사전에 등재된 키 */
export type ComponentStringKey = keyof ComponentStringTable;

/** 문구 해소기 — 변수는 함수형 항목에만 전달된다 */
export type ComponentTranslate = (
  key: ComponentStringKey,
  variables?: Record<string, string | number>,
) => string;

/**
 * 이 패키지가 화면에 그리는 문구 전부.
 *
 * `en-US` 가 fallback 이다 — 등재되지 않은 locale 은 여기로 떨어진다.
 * 변수를 받는 항목만 함수다 (문자열 값은 그대로 반환되며 `{var}` 가 치환되지 않는다).
 */
export const COMPONENT_STRINGS: Record<
  "en-US" | "ko-KR",
  ComponentStringTable
> = {
  "en-US": {
    loadingData: "⏳ Loading data…",
    loadingDataPlain: "Loading data…",
    loading: "⏳ Loading…",
    loadingPlain: "Loading…",
    loadingLabel: "Loading",
    error: "❌ Error",
    errorLabel: "Error",
    errorWithMessage: (args: StringVariables) =>
      `❌ Error: ${args?.message ?? ""}`,
    loadFailed: "Couldn't load the data",
    partLoadFailed: "Couldn't load this part.",
    retry: "Try again",
    emptyData: "No data to show",
    required: "Required",
    collectionValue: "Collection value",
    itemInfo: (args: StringVariables) => `${args?.title ?? ""} info`,
    timeLabel: "Time",
    startTimeLabel: "Start time",
    endTimeLabel: "End time",
    menuTriggerLabel: "Menu",
    showPassword: "Show password",
    hidePassword: "Hide password",
    tokenSuggestions: "Token suggestions",
    chartRowsRefused: "Too many rows to chart",
    chartRowsFailed: "Could not load every row",
    chartRowsLoading: "Loading every row…",
    chartRowsIncomplete: "May show part of the data",
    chartLegendMore: (args) => `Show ${args?.count} more legend items`,
    chartNoData: "No data",
    chartUnconnected: "No data connected",
    chartInvalid: "Check chart settings",
  },
  "ko-KR": {
    loadingData: "⏳ 데이터 로딩 중...",
    loadingDataPlain: "데이터 로딩 중...",
    loading: "⏳ 로딩 중...",
    loadingPlain: "로딩 중...",
    loadingLabel: "로딩 중",
    error: "❌ 오류",
    errorLabel: "오류",
    errorWithMessage: (args: StringVariables) =>
      `❌ 오류: ${args?.message ?? ""}`,
    loadFailed: "데이터를 불러오지 못했습니다",
    partLoadFailed: "이 부분을 불러오지 못했습니다.",
    retry: "다시 시도",
    emptyData: "표시할 데이터가 없습니다",
    required: "필수",
    collectionValue: "컬렉션 값",
    itemInfo: (args: StringVariables) => `${args?.title ?? ""} 정보`,
    timeLabel: "시간",
    startTimeLabel: "시작 시간",
    endTimeLabel: "종료 시간",
    menuTriggerLabel: "메뉴",
    showPassword: "비밀번호 표시",
    hidePassword: "비밀번호 숨기기",
    tokenSuggestions: "토큰 후보",
    chartRowsRefused: "행이 너무 많아 그릴 수 없습니다",
    chartRowsFailed: "모든 행을 불러오지 못했습니다",
    chartRowsLoading: "모든 행을 불러오는 중…",
    chartRowsIncomplete: "데이터의 일부만 표시될 수 있습니다",
    chartLegendMore: (args) => `범례 ${args?.count}개 더 보기`,
    chartNoData: "데이터가 없습니다",
    chartUnconnected: "연결된 데이터가 없습니다",
    chartInvalid: "차트 설정을 확인하세요",
  },
};

/**
 * 주변 locale 로 문구를 푸는 해소기.
 *
 * 기본값 prop (`message = "표시할 데이터가 없습니다"`) 자리에서는 훅을 부를 수 없다 —
 * 그런 자리는 기본값을 `undefined` 로 두고 본문에서 `?? t("...")` 로 채운다.
 */
export function useComponentStrings(): ComponentTranslate {
  const formatter = useLocalizedStringFormatter(
    COMPONENT_STRINGS,
    "@composition/shared",
  );
  return useMemo(
    () => (key, variables) => formatter.format(key, variables),
    [formatter],
  );
}
