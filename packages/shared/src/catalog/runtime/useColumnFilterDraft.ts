import { isRelativeDateOp } from "../../collections/view/comparison";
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
import {
  FILTER_STRINGS,
  CATALOG_FILTER_SHOWN_VALUES,
  isEmptyValue,
  candidateText,
  filterValueCollator,
} from "./columnFilterStrings";
export { candidateText, SEARCHED_VALUES } from "./columnFilterStrings";
import {
  CATALOG_RELATIVE_DATE_OPS,
  catalogRelativeDateOf,
} from "./filterRelativeDates";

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
    if (!server) {
      typed.current = false;
      return;
    }
    // (The first read is at once; a typed search waits — the next keystroke cancels it.)
    const delay = typed.current ? SERVER_SEARCH_DELAY : 0;
    typed.current = true;
    const timer = setTimeout(() => read(search, undefined), delay);
    return () => {
      clearTimeout(timer);
      request.current?.abort();
      asking.current = undefined;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a read per search
  }, [server, search]);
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
  const op = draft?.op;
  const many = op !== undefined && catalogFilterPicksMany(op);
  const relative =
    view?.kind === "date" &&
    op !== undefined &&
    op !== "between" &&
    CATALOG_RELATIVE_DATE_OPS.includes(op);
  const token =
    relative && draft ? catalogRelativeDateOf(draft.text) : undefined;
  const usesCandidates =
    !token && (many || op === "equals" || op === "notEquals");
  const served = useServerFacet(
    usesCandidates && view?.kind !== "boolean" ? facet?.server : undefined,
    search,
  );
  // (In the values' order — numbers by value, the rest by the locale's; the empty one last.)
  const sorted = useMemo(() => {
    if (!usesCandidates) return [];
    const values: readonly {
      value: unknown;
      count: number;
      label?: string;
      inactive?: boolean;
    }[] =
      view?.kind === "boolean"
        ? [
            { value: true, count: NaN },
            { value: false, count: NaN },
          ]
        : (served.values ?? (facet?.server ? [] : (facet?.values ?? [])));
    const collator = filterValueCollator(locale);
    const numbered = values.map((item, index) => ({
      ...item,
      id: String(index),
    }));
    // (ADR-341 — a choice field's candidates stand in the choices' order.)
    if (facet?.ordered && !served.values) return numbered;
    return numbered.sort((a, b) =>
      isEmptyValue(a.value) || isEmptyValue(b.value)
        ? Number(isEmptyValue(a.value)) - Number(isEmptyValue(b.value))
        : typeof a.value === "number" && typeof b.value === "number"
          ? a.value - b.value
          : collator.compare(String(a.value), String(b.value)),
    );
  }, [usesCandidates, view?.kind, facet, served.values, locale]);
  const candidates = useMemo(() => {
    // (The server searched its own values.)
    const needle = facet?.server ? "" : search.trim().toLocaleLowerCase(locale);
    return needle
      ? sorted.filter((item) =>
          (item.label ?? candidateText(item.value, strings))
            .toLocaleLowerCase(locale)
            .includes(needle),
        )
      : sorted;
  }, [sorted, search, locale, strings, facet?.server]);
  if (!view || !draft) return null;
  const set = (patch: Partial<CatalogColumnFilterDraft>) =>
    setDraft({ ...draft, ...patch });
  const inputType: "number" | "date" | "text" =
    view.kind === "number" || (!!op && isRelativeDateOp(op))
      ? "number"
      : view.kind === "date"
        ? "date"
        : "text";
  const listed =
    usesCandidates && (many || candidates.length > 0 || !!facet?.server);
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
    op: draft.op,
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
