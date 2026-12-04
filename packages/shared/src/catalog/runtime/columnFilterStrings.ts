import { CATALOG_FILTER_WORDS, type CatalogFilterWords } from "./filterWording";

export interface FilterStrings extends CatalogFilterWords {
  readonly title: string;
  readonly condition: string;
  readonly value: string;
  readonly from: string;
  readonly to: string;
  readonly unit: string;
  /** Phase 5 — a date condition's value kind (a day typed, or a relative date). */
  readonly date: string;
  readonly exactDate: string;
  readonly values: string;
  readonly searchValues: string;
  readonly apply: string;
  readonly clear: string;
  readonly loaded: (rows: number) => string;
  readonly more: (rows: number) => string;
  readonly loadingValues: string;
  readonly valuesFailed: string;
  readonly range: (min: string, max: string) => string;
}

export const FILTER_STRINGS: Readonly<Record<string, FilterStrings>> = {
  en: {
    ...CATALOG_FILTER_WORDS.en!,
    title: "Filter",
    condition: "Condition",
    value: "Value",
    from: "From",
    to: "To",
    unit: "Unit",
    date: "Date",
    exactDate: "Exact date",
    values: "Values",
    searchValues: "Search values",
    apply: "Apply",
    clear: "Clear",
    loaded: (rows) => `Values of the ${rows} loaded rows`,
    more: (rows) => `${rows} more — search to narrow`,
    loadingValues: "Loading values…",
    valuesFailed: "Couldn't load the values",
    range: (min, max) => `${min} – ${max}`,
  },
  ko: {
    ...CATALOG_FILTER_WORDS.ko!,
    title: "필터",
    condition: "조건",
    value: "값",
    from: "시작",
    to: "끝",
    unit: "단위",
    date: "날짜",
    exactDate: "날짜 지정",
    values: "값 목록",
    searchValues: "값 검색",
    apply: "적용",
    clear: "지우기",
    loaded: (rows) => `불러온 ${rows} 행 기준`,
    more: (rows) => `${rows} 개 더 — 검색으로 좁히기`,
    loadingValues: "값을 불러오는 중…",
    valuesFailed: "값을 불러오지 못함",
    range: (min, max) => `${min} – ${max}`,
  },
};

/** The candidate values shown at once (a list past it is narrowed by the value search). */
export const CATALOG_FILTER_SHOWN_VALUES = 200;
/** Past this many candidates the list has a search field. */
export const SEARCHED_VALUES = 20;

/** A candidate value with nothing in it (no value · `""`). */
export const isEmptyValue = (value: unknown) =>
  value === null || value === undefined || value === "";

/** A candidate's text (the empty one named). */
export const candidateText = (
  value: unknown,
  strings: FilterStrings,
): string => (isEmptyValue(value) ? strings.empty : String(value));
