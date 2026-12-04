import { CATALOG_FILTER_WORDS, type CatalogFilterWords } from "./filterWording";

export interface FilterStrings extends CatalogFilterWords {
  readonly title: string;
  readonly value: string;
  readonly from: string;
  readonly exactDate: string;
  readonly values: string;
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
    value: "Value",
    from: "From",
    exactDate: "Exact date",
    values: "Values",
    loaded: (rows) => `Values of the ${rows} loaded rows`,
    more: (rows) => `${rows} more — search to narrow`,
    loadingValues: "Loading values…",
    valuesFailed: "Couldn't load the values",
    range: (min, max) => `${min} – ${max}`,
  },
  ko: {
    ...CATALOG_FILTER_WORDS.ko!,
    title: "필터",
    value: "값",
    from: "시작",
    exactDate: "날짜 지정",
    values: "값 목록",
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

const collators = new Map<string, Intl.Collator>();
/** The candidates' text order (numbers inside text by value) — one collator per locale. */
export function filterValueCollator(locale: string): Intl.Collator {
  let collator = collators.get(locale);
  if (!collator) {
    collator = new Intl.Collator(locale, { numeric: true });
    collators.set(locale, collator);
  }
  return collator;
}

/**
 * A between's first field reads 「From」 while its label is still the origin's 「Value」 (an author's
 * own label stays) — the Canvas sample and the running popover both ask this.
 */
export function filterRangeStartLabel(
  op: string | undefined,
  label: unknown,
  strings: FilterStrings,
): string | undefined {
  return op === "between" && label === strings.value ? strings.from : undefined;
}

/** A candidate value with nothing in it (no value · `""`). */
export const isEmptyValue = (value: unknown) =>
  value === null || value === undefined || value === "";

/** A candidate's text (the empty one named). */
export const candidateText = (
  value: unknown,
  strings: FilterStrings,
): string => (isEmptyValue(value) ? strings.empty : String(value));
