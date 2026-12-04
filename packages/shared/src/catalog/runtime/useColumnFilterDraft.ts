import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale } from "react-aria-components/I18nProvider";
import type { CatalogColumnFilterAccess } from "./tableOperationsDom.runtime";
import type { CatalogTableFacet } from "./tableColumnMenu";
import {
  catalogColumnFilterDraft,
  catalogFilterPicksMany,
  type CatalogColumnFilterDraft,
} from "./tableColumnFilterDraft";
import { catalogLocalized } from "./localizedStrings";
import { CATALOG_FILTER_WORDS, type CatalogFilterWords } from "./filterWording";
import {
  CATALOG_RELATIVE_DATE_OPS,
  catalogRelativeDateOf,
} from "./filterRelativeDates";

interface FilterStrings extends CatalogFilterWords {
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

const FILTER_STRINGS: Readonly<Record<string, FilterStrings>> = {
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
const isEmptyValue = (value: unknown) =>
  value === null || value === undefined || value === "";

/** A candidate's text (the empty one named). */
export const candidateText = (
  value: unknown,
  strings: FilterStrings,
): string => (isEmptyValue(value) ? strings.empty : String(value));

/** ADR-320 사용자 결정 9 — how long a typed search waits before it asks the server (the next keystroke cancels it). */
const SERVER_SEARCH_DELAY = 250;

/**
 * ADR-320 사용자 결정 9 — the server's candidate values (`facet.server`): the first page for the
 * search (after `SERVER_SEARCH_DELAY` once typing starts — a newer search aborts the request
 * before it), the next pages appended (`more`). Undefined `server` = none asked.
 */
function useServerFacet(
  server: CatalogTableFacet["server"],
  search: string,
): {
  values?: readonly { value: unknown; count: number }[];
  loading: boolean;
  failed: boolean;
  more?: () => void;
} {
  const [state, setState] = useState<{
    search: string;
    values?: readonly { value: unknown; count: number }[];
    cursor?: string;
    loading: boolean;
    failed: boolean;
  }>({ search, loading: !!server, failed: false });
  const request = useRef<AbortController | undefined>(undefined);
  const typed = useRef(false);
  const asking = useRef<string | undefined>(undefined);
  const read = (term: string, cursor: string | undefined) => {
    if (!server) return;
    // (The same page asked again while it loads — the list's end reporting twice — is one request.)
    const key = JSON.stringify([term, cursor ?? null]);
    if (cursor !== undefined && asking.current === key) return;
    asking.current = key;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setState((now) => ({ ...now, search: term, loading: true, failed: false }));
    server({ search: term.trim() || undefined, cursor }, controller.signal)
      .then((page) => {
        if (controller.signal.aborted) return;
        asking.current = undefined;
        setState((now) => ({
          search: term,
          values: cursor
            ? [...(now.values ?? []), ...page.values]
            : page.values,
          ...(page.cursor !== undefined ? { cursor: page.cursor } : {}),
          loading: false,
          failed: false,
        }));
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        asking.current = undefined;
        setState((now) => ({ ...now, loading: false, failed: true }));
      });
  };
  useEffect(() => {
    if (!server) return;
    // (The first read is at once; a typed search waits — the next keystroke cancels it.)
    const delay = typed.current ? SERVER_SEARCH_DELAY : 0;
    typed.current = true;
    const timer = setTimeout(() => read(search, undefined), delay);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a read per search
  }, [server, search]);
  useEffect(() => () => request.current?.abort(), []);
  if (!server) return { loading: false, failed: false };
  return {
    ...(state.values ? { values: state.values } : {}),
    loading: state.loading,
    failed: state.failed,
    ...(state.cursor !== undefined && !state.loading
      ? { more: () => read(state.search, state.cursor) }
      : {}),
  };
}

export function useColumnFilterDraft(access: CatalogColumnFilterAccess) {
  const { locale } = useLocale();
  const strings = catalogLocalized(FILTER_STRINGS, locale);
  // (Read once when it opens — the Table's state then.)
  const [view] = useState(() => access.read());
  const [draft, setDraft] = useState<CatalogColumnFilterDraft | undefined>(
    () => view && catalogColumnFilterDraft(view),
  );
  const [search, setSearch] = useState("");
  const facet = view?.facet;
  // (ADR-320 사용자 결정 9 — a server that answers candidate values: its values, its search.)
  const served = useServerFacet(
    view?.kind === "boolean" ? undefined : facet?.server,
    search,
  );
  // (In the values' order — numbers by value, the rest by the locale's; the empty one last.)
  const sorted = useMemo(() => {
    const values =
      view?.kind === "boolean"
        ? [
            { value: true, count: NaN },
            { value: false, count: NaN },
          ]
        : (served.values ?? (facet?.server ? [] : (facet?.values ?? [])));
    const collator = new Intl.Collator(locale, { numeric: true });
    return values
      .map((item, index) => ({ ...item, id: String(index) }))
      .sort((a, b) =>
        isEmptyValue(a.value) || isEmptyValue(b.value)
          ? Number(isEmptyValue(a.value)) - Number(isEmptyValue(b.value))
          : typeof a.value === "number" && typeof b.value === "number"
            ? a.value - b.value
            : collator.compare(String(a.value), String(b.value)),
      );
  }, [view?.kind, facet, served.values, locale]);
  const candidates = useMemo(() => {
    // (The server searched its own values.)
    const needle = facet?.server ? "" : search.trim().toLocaleLowerCase(locale);
    return needle
      ? sorted.filter((item) =>
          candidateText(item.value, strings)
            .toLocaleLowerCase(locale)
            .includes(needle),
        )
      : sorted;
  }, [sorted, search, locale, strings, facet?.server]);
  if (!view || !draft) return null;
  const set = (patch: Partial<CatalogColumnFilterDraft>) =>
    setDraft({ ...draft, ...patch });
  const { op } = draft;
  const many = catalogFilterPicksMany(op);
  const inputType: "number" | "date" | "text" =
    view.kind === "number" || op === "withinLast"
      ? "number"
      : view.kind === "date"
        ? "date"
        : "text";
  // (A list of candidates: the many-value comparisons pick from it; `equals` · `notEquals` fill the
  //  value from it — a boolean's two values are the list.)
  // (ADR-320 Phase 5 — 사용자 결정 7: a date condition's value may be a relative date, kept as its
  //  token — the rows read its days, `filterRelativeDates.ts`.)
  const relative =
    view.kind === "date" &&
    op !== "between" &&
    CATALOG_RELATIVE_DATE_OPS.includes(op);
  const token = relative ? catalogRelativeDateOf(draft.text) : undefined;
  const listed =
    !token &&
    (many ||
      ((op === "equals" || op === "notEquals") &&
        (candidates.length > 0 || !!facet?.server)));
  // (The server pages its values — every page read is shown.)
  const shown = facet?.server
    ? candidates
    : candidates.slice(0, CATALOG_FILTER_SHOWN_VALUES);
  const selectedKeys = shown
    .filter((item) =>
      many
        ? draft.picked.some((picked) => Object.is(picked, item.value))
        : draft.text !== "" && String(item.value) === draft.text,
    )
    .map((item) => item.id);
  const range =
    facet && facet.min !== undefined && facet.max !== undefined
      ? strings.range(String(facet.min), String(facet.max))
      : undefined;
  return {
    locale,
    strings,
    view,
    draft,
    op,
    inputType,
    search,
    setSearch,
    facet,
    served,
    candidates,
    shown,
    selectedKeys,
    set,
    many,
    relative,
    token,
    listed,
    range,
  };
}
