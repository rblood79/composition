/**
 * ADR-284 Decision 6 — a view as an API request: the same conditions the local evaluator runs,
 * written in the endpoint's query format (`EndpointQuerySerialization`):
 *
 * - `suffix` — one query parameter per condition, the field key plus a suffix per comparison
 *   (json-server · PostgREST family: `gender=male` · `name_like=pa` · `age_gte=20`; a list repeats
 *   the parameter), the sort as `_sort` · `_order`. A flat parameter list cannot hold an `or` of
 *   applied conditions, a several-field condition or a comparison the table does not name — those
 *   are left out and **reported** (never silently dropped: R1).
 * - `body` — the condition tree as JSON the server reads whole: `{ where, sort, group, page, total }`
 *   (ADR-291 Decision 6 — a grouping · aggregates go as `group`, the page as `page`, `total: true`
 *   asks for the whole count).
 * - `none` — local only: the session filters the loaded rows itself (a partial result when the
 *   endpoint pages).
 *
 * The skip rule (empty · skip literal · `enabled`) is the evaluator's (`readViewCondition`): a
 * skipped condition is no parameter.
 *
 * ADR-291 Decision 5 — a view that reads a **computed field** anywhere (a condition · the sort · a
 * group key · an aggregate's input) cannot go to the server (it has neither the cell nor the
 * formula): `COMPUTED` is reported, nothing of the view is sent, and the session loads every row
 * (`load: "all"`, up to its cap) to run the whole chain locally — never half a request (conditions
 * on the server, aggregates here: an aggregate answer has no raw cells to recover from). A `suffix`
 * format cannot carry a grouping either: its conditions are sent and the rows are loaded whole
 * (`GROUP` · `load: "all"`), the grouping runs here.
 */
import { isDerivedField } from "../derivedField";
import { outgoingFieldValue } from "../intake/outgoing";
import { resolveField } from "../resolveBoundCollection";
import {
  VIEW_EXTENDED_AGGREGATES,
  type CollectionPeriod,
  type DataFieldPath,
  type ViewAggregate,
  type ViewComparison,
  type ViewCondition,
  type ViewConditionGroup,
  type ViewQuery,
} from "../../catalog/document/types";
import { viewDay } from "./comparison";
import { readScheduleInstant, scheduleWallOf } from "../scheduleSpan";
import { DEFAULT_QUERY_SUFFIXES } from "./querySuffixes";
import {
  readPeriodCondition,
  readViewCondition,
  VIEW_SEARCH_CONDITION,
  viewFieldOf,
  type ViewRunField,
  type ViewRunInput,
} from "./evaluate";

import { VIEW_LOCAL_LOAD_CAP } from "./loadCap";

export { VIEW_LOCAL_LOAD_CAP };

/** An endpoint's query format for the views that read its collection. */
export interface EndpointQuerySerialization {
  kind: "suffix" | "body" | "none";
  /** `suffix`: comparison → parameter suffix (absent = the json-server table below). */
  suffixes?: Partial<Record<ViewComparison, string>>;
  /** `suffix`: the sort's parameter names (default `_sort` · `_order`). */
  sortParam?: string;
  orderParam?: string;
  /**
   * ADR-291 Decision 6 — `suffix`: the page parameters (json-server `_page` · `_limit`), sent when
   * `pageSize` is set (the cursor is the page number, from 1). `body`: `pageSize` is `page.limit`.
   */
  pageParam?: string;
  limitParam?: string;
  pageSize?: number;
  /** The response header holding the whole count (json-server `X-Total-Count`); absent = that. */
  totalHeader?: string;
  /**
   * ADR-315 Phase 2 — `suffix`: the endpoint takes several sorts as comma lists in the sort · order
   * parameters (json-server). Absent = one sort only. `body` always carries the list.
   */
  multiSort?: boolean;
  /**
   * ADR-315 Phase 3 — `suffix`: the parameter a Table's search text goes in (json-server `q` — the
   * server searches its own fields). Absent = a flat format carries no search: a Table on it takes
   * none (`catalogTableSliceServable`). `body` carries the search as a condition over its fields.
   */
  searchParam?: string;
  /**
   * ADR-315 사용자 결정 4 — `body`: the server runs the aggregates added after ADR-291's contract
   * (`median` · `unique` · `uniqueCount` · `extent` · `first` · `last` — `VIEW_EXTENDED_AGGREGATES`).
   * Absent = `count` · `sum` · `mean` · `min` · `max` only: a grouping with another is not sent —
   * every row is loaded and grouped here (`AGGREGATE`), never sent for a server to ignore.
   */
  extendedAggregates?: boolean;
  /**
   * ADR-315 Phase 5 증분 5g — `body`: the server answers a request's `keys` — `{ field, only }`
   * the rows whose key field is exactly one of the values, `{ field, except }` the rows whose key
   * is none of them (breakdown §4.3.3 — an identity, not a condition: no case folding). Absent =
   * not sent (a server that ignores an item it does not know would answer every row).
   */
  keyRows?: boolean;
  /**
   * ADR-315 Phase 5 증분 5g — `suffix`: the parameter of the keys to answer (`keys.only` — one per
   * key) and of the keys to leave out (`keys.except`). Both named = rows by key are sent.
   */
  keyOnlyParam?: string;
  keyExceptParam?: string;
  /**
   * ADR-315 Phase 5 증분 5g — `body`: the server answers a request's `groupOf` — `{ by, values }`
   * the rows its own grouping by `by` puts in the group of `values` (breakdown §4.3.2 · §4.3.3:
   * a group's rows, and a group's next-level groups). Absent = a Table's grouping · totals row
   * over a server's pages loads every row and runs here.
   */
  groupRows?: boolean;
  /**
   * ADR-320 사용자 결정 9 — `body`: the server answers a request's `facet` — `{ field, search,
   * cursor }` the values of that field among the rows the request's `where` keeps, with the rows
   * each gives: `{ items: [{ value, count }], nextCursor }` (`loadCollectionFacet`). Absent = a
   * filter's candidate values are those of the loaded rows (「불러온 N 행 기준」).
   */
  facets?: boolean;
  /**
   * ADR-342 Decision 6 — `suffix`: how the sort goes. `pair` (default — today) = two parameters
   * (`_sort=a&_order=asc`); `joined` = `sort=a,asc` once per sort (Spring Data `Pageable` — it takes
   * several, the entries in order); `none` = no sort is sent (the endpoint takes none — a Table on
   * it takes no sort slice, `catalogTableSliceServable`).
   */
  sortStyle?: "pair" | "joined" | "none";
  /** ADR-342 Decision 6 — `suffix`: the first page's number (default `1`; Spring `Pageable` `0`). */
  pageBase?: 0 | 1;
  /**
   * ADR-342 Decision 6 — a condition over a field through a reference (`team.name`): `dot` sends it
   * under that key (`suffix` a parameter · `body` a field key); absent = not sent, reported
   * (`REFERENCE_PATH` — today).
   */
  referencePaths?: "dot";
  /**
   * ADR-342 Decision 6 — `suffix`: a list condition (`oneOf`) as the same parameter repeated per
   * value (`repeat` — today) or one parameter holding a comma list (`comma`).
   */
  listStyle?: "repeat" | "comma";
  /**
   * ADR-342 Decision 6 — the most values one list condition carries; past it the condition is not
   * sent (`ONE_OF_LIMIT`, the view's rows are loaded and filtered here). Absent = no limit (today —
   * HC5); a server preset writes one (사용자 결정 10).
   */
  oneOfLimit?: number;
  /** ADR-342 — the server kind the panel filled these from (display only; never read here). */
  preset?: string;
  /**
   * ADR-342 Decision 7 — `suffix`: the parameter that carries the one 「as of」 time (the value is
   * ADR-343's), what 「now」 is written as, and the value's notation (ADR-313). Declared here;
   * ADR-343 fills them.
   */
  asOfParam?: string;
  asOfNowValue?: string;
  asOfEncoding?: string;
  /**
   * ADR-342 Decision 4 — declarations of the server's answers to a hierarchy's requests. Named here
   * (so a document keeps them); Phase 3 · 4 read them.
   */
  childRows?: boolean;
  childParentParams?: Readonly<Record<string, string>>;
  childTemplateField?: string;
  childTopParam?: {
    name: string;
    value: string | Readonly<Record<string, string>>;
  };
  childTopValue?: string;
  wholeTree?: boolean;
  wholeTreeParam?: string;
  wholeTreeValue?: string;
  /** ADR-342 Decision 4 · 5 · 7 — what a hierarchy's filter · totals · unit states · periods ask of the server. */
  treeFilter?: boolean;
  treeAggregates?: boolean;
  unitStates?: boolean;
  periodTimeZone?: boolean;
}

/**
 * ADR-320 사용자 결정 9 — a field's candidate values in a request (`body.facet`): the field's key,
 * the text the values contain (the server's search) and the next page of them.
 */
export interface SerializedFacet {
  field: string;
  search?: string;
  cursor?: string;
}

/** ADR-315 Phase 5 증분 5g — a group's rows in a request (`body.groupOf`): its fields and values. */
export interface SerializedGroupOf {
  /** The grouped fields' keys, outer first. */
  by: readonly string[];
  /** The group's values as its group query answered them (`null` is not `""`). */
  values: readonly unknown[];
}

/**
 * ADR-342 Decision 4 — a hierarchy's request (`body.childrenOf`): the direct children of one row
 * (`parent` = its key text), the top level (`parent: null`), or every level at once (`levels: "all"`).
 * `field` is the parent field's key — the hierarchy (a Table may read the same rows by two).
 */
export interface SerializedChildrenOf {
  field: string;
  /** The parent row's key as text; `null` = the top level. Absent with `levels: "all"`. */
  parent?: string | null;
  levels?: "all";
  /** The row key field's key — types `parent` (a number key goes as a number, `keys` rule). */
  keyField?: string;
}

/** ADR-315 Phase 5 증분 5g — what a request asks for besides its view (§4.3.3 — identities). */
export interface SerializedRequestItems {
  keys?: SerializedKeyRows;
  groupOf?: SerializedGroupOf;
  /** ADR-342 Decision 4 — a hierarchy's level: the children of a row · the top · every level. */
  childrenOf?: SerializedChildrenOf;
  /** ADR-320 사용자 결정 9 — a field's candidate values: the request is that alone (no page · sort). */
  facet?: SerializedFacet;
  /**
   * ADR-342 §4.5 — the 「as of」 moment of every request of a table (main · children · totals ·
   * candidate values): its text as the period's owner (ADR-343) wrote it — a `suffix` endpoint that
   * names `asOfParam` carries it as that parameter, the same text in every request.
   */
  asOf?: string;
}

/**
 * ADR-315 Phase 5 증분 5g — rows by key in a request (`body.keys` · the key parameters): the item
 * keys as the key field's values (by its type — a number key `5` is not the text `"5"`).
 */
export interface SerializedKeyRows {
  /** The key field's key. */
  field: string;
  only?: readonly string[];
  except?: readonly string[];
}

export { VIEW_SEARCH_CONDITION };

/** A sort entry as a request carries it (`body.sort` — one entry an object, more a list). */
export interface SerializedSort {
  field: string;
  direction: "ascending" | "descending";
  empty?: "first" | "last";
}

export { DEFAULT_QUERY_SUFFIXES };

export type SerializationWarningCode =
  /** An `or` of applied conditions in a flat parameter list. */
  | "OR_GROUP"
  /** A comparison the suffix table does not name. */
  | "COMPARISON"
  /** A condition over several fields (any of them) in a flat parameter list. */
  | "MULTI_FIELD"
  /** A field path through a reference (Phase 4 — `expand=`). */
  | "REFERENCE_PATH"
  /** A field or reference that does not resolve. */
  | "BROKEN"
  /**
   * A body format on a `GET` · `HEAD` endpoint (the body is not sent). ADR-320 Decision 4 — a view
   * with something to carry is not the server's then: every row is loaded and it runs here.
   */
  | "GET_BODY"
  /**
   * ADR-320 Decision 4 — a `suffix` format: a condition's parameter key (its field + the
   * comparison's suffix) is already in the request — another condition's, or the endpoint's own
   * URL's. A server reads a repeated key as `or`, so the later condition is not sent: every row is
   * loaded and the view runs here. (One condition's list — `oneOf` — is one key repeated: sent.)
   */
  | "DUPLICATE_KEY"
  /** Several different views read one endpoint's collection (one request — none sent). */
  | "MULTI_VIEW"
  /** A grouping · aggregates in a `suffix` format: not parameters — every row is loaded, grouped here. */
  | "GROUP"
  /** ADR-315 Phase 2 — several sorts in a `suffix` format that takes one: only the first is sent. */
  | "MULTI_SORT"
  /** ADR-315 Phase 5 증분 5g — rows by key the endpoint names no request for: not sent. */
  | "KEYS"
  /** ADR-315 Phase 5 증분 5g — a group's rows the endpoint names no request for: not sent. */
  | "GROUP_OF"
  /**
   * ADR-342 Decision 4 — a hierarchy request the endpoint does not declare (`childRows` ·
   * `childParentParams` for that field · `wholeTree`): it is not sent; the rows are read whole.
   */
  | "CHILDREN_OF"
  /** ADR-320 사용자 결정 9 — candidate values the endpoint names no request for: not sent. */
  | "FACET"
  /**
   * ADR-315 사용자 결정 4 — a `body` grouping with an aggregate the endpoint has not said it runs
   * (`extendedAggregates`): the grouping is not sent, every row is loaded and grouped here.
   */
  | "AGGREGATE"
  /**
   * ADR-291 Decision 5 — the view reads a computed field (a condition · the sort · a group key · an
   * aggregate's input): nothing of it is sent, every row is loaded, the whole chain runs here.
   */
  | "COMPUTED"
  /**
   * ADR-342 Decision 6 — a list condition holds more values than the endpoint's `oneOfLimit`: it is
   * not sent (a long URL · an Oracle `IN` past 1,000 is the server's error) — the view's rows are
   * loaded and filtered here (HC1).
   */
  | "ONE_OF_LIMIT"
  /** ADR-342 Decision 6 — a sort the endpoint's `sortStyle: none` does not carry: not sent. */
  | "SORT_UNSENT"
  /**
   * ADR-343 Decision 4 — a period condition the request cannot carry (the endpoint declares no
   * `periodTimeZone` for a `body`, no as-of parameter · another period's · a second one for the
   * `suffix`, a value its notation cannot write): it is not sent — the view's rows are loaded and
   * judged here (past the cap the view is refused).
   */
  | "PERIOD";

export interface SerializationWarning {
  code: SerializationWarningCode;
  /** The condition (or group) it is about; absent = the whole view · endpoint. */
  conditionId?: string;
  comparison?: ViewComparison;
  /** `COMPUTED`: the aggregate (its `as`) reading a computed field. `AGGREGATE`: the one not run. */
  aggregate?: string;
  /** `COMPUTED`: the computed field's key. */
  field?: string;
}

/** `body`: a grouping · aggregates as the server runs them (ADR-291 Decision 6). */
export interface SerializedViewGroup {
  by: string[];
  aggregates: {
    fn: ViewAggregate["fn"];
    field?: string;
    as: string;
    /** ADR-342 §4.3 — over a hierarchy: the parent field and the rows read (`leaves` · `top`). */
    tree?: { by: string; scope: "leaves" | "top" };
  }[];
}
export interface SerializedViewQuery {
  /** `suffix`: the parameters, in condition order. */
  params: [string, string][];
  /** `body`: the JSON the request carries. */
  body?: {
    where?: unknown;
    sort?: SerializedSort | SerializedSort[];
    group?: SerializedViewGroup;
    page?: { cursor?: string; limit?: number };
    total?: true;
    /** ADR-320 사용자 결정 9 — a field's candidate values (a request of those alone). */
    facet?: SerializedFacet;
  };
  warnings: SerializationWarning[];
  /**
   * `"all"` = the session loads every page (to its cap) before the view can be right: the view
   * reads a computed field (`COMPUTED` — nothing sent), or a `suffix` format cannot carry its
   * grouping (`GROUP` — conditions sent, grouped here). Absent = the answer is the view's result.
   */
  load?: "all";
}

/** A value as a parameter: a day for date-like objects, else its text. */
function text(value: unknown): string {
  if (value !== null && typeof value === "object" && !Array.isArray(value))
    return viewDay(value) ?? JSON.stringify(value);
  return String(value);
}

/**
 * ADR-313 Decision 5 — a field's value as the server reads it: a declared notation writes it back
 * (`true` → `"Y"`, a day → `"20261106"`); undeclared fields send the value as before.
 */
function fieldText(field: ViewRunField | undefined, value: unknown): string {
  const written = outgoingFieldValue(field, dateLike(value), "text");
  return written === undefined ? text(value) : (written as string);
}
function fieldJson(field: ViewRunField | undefined, value: unknown): unknown {
  if (!field?.encoding) return value;
  const one = (item: unknown) =>
    outgoingFieldValue(field, dateLike(item), "json") ?? item;
  if (value instanceof Set) return [...value].map(one);
  return Array.isArray(value) ? value.map(one) : one(value);
}
/** A date-like object (a picker's value) as its day text, so a date notation can read it. */
function dateLike(value: unknown): unknown {
  return value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    !(value instanceof Set)
    ? (viewDay(value) ?? value)
    : value;
}

/**
 * ADR-343 Decision 4 — the one `validAt` a `suffix` as-of parameter can carry: the only top-level
 * 「and」 `validAt` over the `asOfServer` period in the whole chain (a second, another period's, or
 * one under an 「or」 is not sent — `PERIOD`). Its condition id, if there is exactly one.
 */
function asOfConditionOf(
  queries: readonly ViewQuery[],
  periods: readonly CollectionPeriod[] | undefined,
): string | undefined {
  const found: string[] = [];
  for (const query of queries)
    if (query.where.op === "and")
      for (const item of query.where.items)
        if (
          !("items" in item) &&
          item.period !== undefined &&
          item.op === "validAt" &&
          periods?.find((period) => period.id === item.period)?.asOfServer
        )
          found.push(item.id);
  return found.length === 1 ? found[0] : undefined;
}

/** A discarded OR can contain a period that requires the complete result for local evaluation. */
function warnOmittedPeriods(
  group: ViewConditionGroup,
  warnings: SerializationWarning[],
  active?: (condition: ViewCondition) => boolean,
): void {
  for (const item of group.items) {
    if ("items" in item) warnOmittedPeriods(item, warnings, active);
    else if (
      (item.period !== undefined || item.op === "withinNext") &&
      (!active || active(item))
    )
      warnings.push({ code: "PERIOD", conditionId: item.id });
  }
}

/** The viewer's day of an instant (`YYYY-MM-DD`). */
const localDay = (instant: number, timeZone: string): string =>
  new Date(scheduleWallOf(instant, timeZone)).toISOString().slice(0, 10);

/**
 * ADR-343 Decision 4 — the as-of argument in the endpoint's notation (`asOfEncoding`): a day or an
 * instant. Undefined = the notation cannot write it (a day-only notation for an instant, an offset-less
 * one for an absolute moment, a number notation for a day, any other).
 */
function asOfArgument(
  encoding: string | undefined,
  what: { day: string } | { instant: number },
): string | undefined {
  if (encoding === undefined || encoding === "iso")
    return "day" in what ? what.day : new Date(what.instant).toISOString();
  if (encoding === "compactDate")
    return "day" in what ? what.day.replace(/-/g, "") : undefined;
  if (encoding === "epochMs")
    return "instant" in what ? String(what.instant) : undefined;
  if (encoding === "epochSec")
    return "instant" in what
      ? String(Math.floor(what.instant / 1000))
      : undefined;
  return undefined;
}

/** A period condition's asked value as the body writes it: a date as its day, a time as a `Z` instant. */
function periodBodyValue(value: unknown, timeZone: string): string | null {
  if (value === undefined || value === null || value === "") return null;
  const read = readScheduleInstant(value, timeZone);
  if (!read) return null;
  return read.dateOnly
    ? localDay(read.instant, timeZone)
    : new Date(read.instant).toISOString();
}

/** A list condition's values (a `Set` · an array · one value). */
function listValues(value: unknown): unknown[] {
  return value instanceof Set
    ? [...value]
    : Array.isArray(value)
      ? value
      : [value];
}

/**
 * ADR-291 Decision 5 — where a view chain reads a computed field (`ViewRunField.formula`): a
 * condition's field, the sort's, a group key, an aggregate's input. A computed field reading
 * another is computed itself, so the transit is in the set. A sort held by a variable is judged by
 * the run (`serializeViewQueries` resolves it); the static limits take it as not computed.
 */
export function computedViewUses(
  input: Pick<ViewRunInput, "queries" | "schema"> &
    Partial<Pick<ViewRunInput, "resolve">>,
): SerializationWarning[] {
  const warnings: SerializationWarning[] = [];
  const computedOf = (path: DataFieldPath): ViewRunField | undefined => {
    const field = viewFieldOf(path, input.schema);
    return isDerivedField(field) ? field : undefined;
  };
  const visit = (item: ViewCondition | ViewConditionGroup) => {
    if ("items" in item) {
      item.items.forEach(visit);
      return;
    }
    const computed = item.fields.map(computedOf).find((field) => field);
    if (computed)
      warnings.push({
        code: "COMPUTED",
        conditionId: item.id,
        field: computed.key,
      });
  };
  for (const query of input.queries) {
    visit(query.where);
    for (const path of query.groupBy ?? []) {
      const computed = computedOf(path);
      if (computed) warnings.push({ code: "COMPUTED", field: computed.key });
    }
    for (const aggregate of query.aggregates ?? []) {
      const computed = aggregate.field && computedOf(aggregate.field);
      if (computed)
        warnings.push({
          code: "COMPUTED",
          aggregate: aggregate.as,
          field: computed.key,
        });
    }
    for (const sort of query.sort ?? []) {
      if ("field" in sort) {
        const computed = computedOf(sort.field);
        if (computed) warnings.push({ code: "COMPUTED", field: computed.key });
      } else if (input.resolve) {
        const value = input.resolve(`!var.${sort.variableId}`)?.value as
          { column?: unknown } | undefined;
        const column =
          value && typeof value === "object" ? String(value.column) : undefined;
        const computed =
          column !== undefined
            ? input.schema.find(
                (item) =>
                  isDerivedField(item) &&
                  (item.id === column.replace(/^data:field:/, "") ||
                    item.key === column),
              )
            : undefined;
        if (computed) warnings.push({ code: "COMPUTED", field: computed.key });
      }
    }
  }
  return warnings;
}

/**
 * ADR-315 Phase 5 증분 5g — an item key as its key field's value: the field's type reads it (a
 * number field's `"5"` is `5`, a boolean's `"true"` is `true`); any other is the text.
 */
function keyFieldValue(field: ViewRunField | undefined, key: string): unknown {
  if (field?.type === "number") {
    const number = Number(key);
    return key.trim() !== "" && Number.isFinite(number) ? number : key;
  }
  if (field?.type === "boolean" && (key === "true" || key === "false"))
    return key === "true";
  return key;
}

/**
 * The views of a binding (the last is the bound one; a derived view's sources first) as one
 * request. Only the bound view chain's conditions and the last sort are sent. `page` = the load's
 * cursor (a `suffix` page number · a `body` cursor) — the format's page parameters carry it.
 */
export function serializeViewQueries(
  serialization: EndpointQuerySerialization,
  input: Pick<ViewRunInput, "queries" | "schema" | "resolve"> &
    Partial<Pick<ViewRunInput, "references" | "periods" | "now" | "timeZone">>,
  method = "GET",
  page?: { cursor?: string },
  /**
   * ADR-315 Phase 5 증분 5g — rows by key (a Table's pinned rows · the page without them) and a
   * group's rows (an open group's children).
   */
  items?: SerializedRequestItems,
  /**
   * ADR-320 Decision 4 — the parameter keys the endpoint's own URL already has (its path · its
   * default query · its resolved templates · the load arguments — the request as it goes).
   */
  taken?: Iterable<string>,
): SerializedViewQuery {
  const keys = items?.keys;
  const groupOf = items?.groupOf;
  const childrenOf = items?.childrenOf;
  const facet = items?.facet;
  const warnings: SerializationWarning[] = [];
  const params: [string, string][] = [];
  // (ADR-351 Decision 1 — no format, yet its `{{ parentKey }}` address answers a hierarchy's levels:
  //  a level is asked with nothing added; a view that asks for more runs here, over every row.)
  // (ADR-291 Decision 5 — a computed field anywhere in the chain: the whole view runs here.)
  if (viewRunsOverEveryRow(serialization, input))
    return {
      params,
      warnings: serialization.kind === "none" ? [] : computedViewUses(input),
      load: "all",
    };
  if (serialization.kind === "none") return { params, warnings };
  const suffixes = serialization.suffixes ?? DEFAULT_QUERY_SUFFIXES;
  // (ADR-342 Decision 6 — `referencePaths: dot`: a field through a reference is sent under its
  //  dotted key (`team.name`). Without it the references are not read: such a condition is
  //  reported (`REFERENCE_PATH`), as before.)
  const dotPaths = serialization.referencePaths === "dot";
  const references = dotPaths ? input.references : undefined;
  const readInput = dotPaths ? input : { ...input, references: undefined };
  const keyOf = (condition: ViewCondition, index = 0) =>
    viewFieldOf(condition.fields[index]!, input.schema, references)?.key;
  // (ADR-320 — the keys the request has so far: a condition whose key is one of them is not sent.)
  const sent = new Set<string>(taken ?? []);
  let duplicate = false;
  const takes = (condition: ViewCondition, names: readonly string[]) => {
    if (names.some((name) => sent.has(name))) {
      warnings.push({ code: "DUPLICATE_KEY", conditionId: condition.id });
      duplicate = true;
      return false;
    }
    for (const name of names) sent.add(name);
    return true;
  };

  /**
   * ADR-343 Decision 4 — a period condition as a body item (the server knows no period id: the two
   * fields' keys). Only an endpoint that declares `periodTimeZone` receives it, with the viewer's
   * zone (the server resolves a date and `endIncluded`'s next day 0:00 in it); else it is `PERIOD`.
   */
  const periodBody = (condition: ViewCondition): unknown => {
    const read = readPeriodCondition(condition, readInput);
    if (read.skip) {
      if (read.broken)
        warnings.push({ code: "BROKEN", conditionId: condition.id });
      return undefined;
    }
    if (
      serialization.periodTimeZone !== true ||
      read.window.end <= read.window.start
    ) {
      warnings.push({ code: "PERIOD", conditionId: condition.id });
      return undefined;
    }
    const value =
      condition.op === "overlaps"
        ? [
            periodBodyValue(read.asked.range?.[0], read.timeZone),
            periodBodyValue(read.asked.range?.[1], read.timeZone),
          ]
        : periodBodyValue(read.asked.value, read.timeZone);
    return {
      period: {
        start: read.start.key,
        end: read.end.key,
        ...(read.endIncluded ? { endIncluded: true } : {}),
      },
      op: condition.op,
      ...(value !== null ? { value } : {}),
      timeZone: read.timeZone,
    };
  };
  /** A condition's JSON for the body format, or undefined when it is skipped. */
  const bodyCondition = (condition: ViewCondition): unknown => {
    if (condition.period !== undefined) return periodBody(condition);
    const read = readViewCondition(condition, readInput);
    if (read.skip) {
      if (read.broken)
        warnings.push({ code: "BROKEN", conditionId: condition.id });
      return undefined;
    }
    if (!dotPaths && condition.fields.some((path) => path.length > 1))
      warnings.push({ code: "REFERENCE_PATH", conditionId: condition.id });
    // (ADR-342 — a list past the endpoint's limit is not sent: the view runs here.)
    if (
      condition.op === "oneOf" &&
      serialization.oneOfLimit !== undefined &&
      listValues(read.value).length > serialization.oneOfLimit
    ) {
      warnings.push({ code: "ONE_OF_LIMIT", conditionId: condition.id });
      return undefined;
    }
    return {
      fields: read.fields.map((field) => field.key),
      op: condition.op,
      ...(read.value !== undefined
        ? {
            value:
              read.fields.length === 1
                ? fieldJson(read.fields[0], read.value)
                : read.value,
          }
        : {}),
      ...(condition.sensitivity ? { sensitivity: condition.sensitivity } : {}),
      ...(condition.unit ? { unit: condition.unit } : {}),
    };
  };
  const bodyGroup = (group: ViewConditionGroup): unknown => {
    const items = group.items
      .map((item) => ("items" in item ? bodyGroup(item) : bodyCondition(item)))
      .filter((item) => item !== undefined);
    return items.length ? { op: group.op, items } : undefined;
  };

  const asOfCondition = asOfConditionOf(input.queries, input.periods);
  const periodSuffix = (condition: ViewCondition) => {
    const read = readPeriodCondition(condition, readInput);
    if (read.skip) {
      if (read.broken)
        warnings.push({ code: "BROKEN", conditionId: condition.id });
      return;
    }
    const unsent = () =>
      warnings.push({ code: "PERIOD", conditionId: condition.id });
    if (
      condition.id !== asOfCondition ||
      !serialization.asOfParam ||
      items?.asOf !== undefined
    )
      return unsent();
    const { timeZone } = read;
    const asked = read.asked.value;
    let argument: string | undefined;
    if (read.period.dateOnly) {
      // (A date-only period: the viewer's local day — the asked day, or today.)
      argument = asOfArgument(serialization.asOfEncoding, {
        day: localDay(read.window.start, timeZone),
      });
    } else if (asked === undefined || asked === null || asked === "") {
      // (「now」: the server's own spelling when the endpoint declares one, else this session's instant.)
      argument =
        serialization.asOfNowValue ??
        asOfArgument(serialization.asOfEncoding, { instant: read.now });
    } else {
      const at = readScheduleInstant(asked, timeZone);
      // (A date asked of an instant period has no one moment — not sent.)
      argument =
        at && !at.dateOnly
          ? asOfArgument(serialization.asOfEncoding, { instant: at.instant })
          : undefined;
    }
    if (argument === undefined) return unsent();
    if (!takes(condition, [serialization.asOfParam])) return;
    params.push([serialization.asOfParam, argument]);
  };

  /** A condition's parameters for the suffix format. */
  const suffixCondition = (condition: ViewCondition) => {
    if (condition.period !== undefined) return periodSuffix(condition);
    const read = readViewCondition(condition, readInput);
    if (read.skip) {
      if (read.broken)
        warnings.push({ code: "BROKEN", conditionId: condition.id });
      return;
    }
    if (condition.op === "withinNext") {
      warnings.push({ code: "PERIOD", conditionId: condition.id });
      return;
    }
    // (ADR-315 Phase 3 — a Table's search: the endpoint's search parameter carries the text.)
    if (condition.id === VIEW_SEARCH_CONDITION && serialization.searchParam) {
      // (The text as typed: it is no field's value — no field notation writes it back.)
      params.push([serialization.searchParam, String(read.value ?? "")]);
      return;
    }
    if (condition.fields.length > 1) {
      warnings.push({ code: "MULTI_FIELD", conditionId: condition.id });
      return;
    }
    if (condition.fields[0]!.length > 1 && !dotPaths) {
      warnings.push({ code: "REFERENCE_PATH", conditionId: condition.id });
      return;
    }
    const key = keyOf(condition)!;
    const { op } = condition;
    if (op === "between") {
      const [low, high] = Array.isArray(read.value) ? read.value : [];
      const gte = suffixes.gte;
      const lte = suffixes.lte;
      if (gte === undefined || lte === undefined) {
        warnings.push({
          code: "COMPARISON",
          conditionId: condition.id,
          comparison: op,
        });
        return;
      }
      const has = (end: unknown) =>
        end !== undefined && end !== null && end !== "";
      if (
        !takes(condition, [
          ...(has(low) ? [`${key}${gte}`] : []),
          ...(has(high) ? [`${key}${lte}`] : []),
        ])
      )
        return;
      if (has(low))
        params.push([`${key}${gte}`, fieldText(read.fields[0], low)]);
      if (has(high))
        params.push([`${key}${lte}`, fieldText(read.fields[0], high)]);
      return;
    }
    const suffix = suffixes[op];
    if (suffix === undefined) {
      warnings.push({
        code: "COMPARISON",
        conditionId: condition.id,
        comparison: op,
      });
      return;
    }
    const values = op === "oneOf" ? listValues(read.value) : [read.value];
    // (ADR-342 — a list past the endpoint's limit is not sent: its rows are loaded and filtered here.)
    if (
      op === "oneOf" &&
      serialization.oneOfLimit !== undefined &&
      values.length > serialization.oneOfLimit
    ) {
      warnings.push({ code: "ONE_OF_LIMIT", conditionId: condition.id });
      return;
    }
    if (!takes(condition, [`${key}${suffix}`])) return;
    // (ADR-342 — `listStyle: comma`: one parameter holding the list.)
    if (op === "oneOf" && serialization.listStyle === "comma")
      params.push([
        `${key}${suffix}`,
        values.map((value) => fieldText(read.fields[0], value)).join(","),
      ]);
    else
      for (const value of values)
        params.push([`${key}${suffix}`, fieldText(read.fields[0], value)]);
  };
  const active = (item: ViewCondition) =>
    item.period !== undefined
      ? !readPeriodCondition(item, input).skip
      : !readViewCondition(item, input).skip;
  /** A group in the suffix format: `and` flattens; an `or` of two or more applied items cannot. */
  const suffixGroup = (group: ViewConditionGroup) => {
    const applied = group.items.filter(
      (item) => "items" in item || active(item),
    );
    if (group.op === "or" && applied.length > 1) {
      warnings.push({ code: "OR_GROUP", conditionId: group.id });
      warnOmittedPeriods(group, warnings, active);
      return;
    }
    for (const item of group.items)
      if ("items" in item) suffixGroup(item);
      else suffixCondition(item);
  };

  const queries = input.queries;
  const last = queries[queries.length - 1];
  /** The last view's sort entries as the request names them (a field by its key). */
  const sortsOf = (query: ViewQuery | undefined): SerializedSort[] =>
    (query?.sort ?? []).flatMap((sort): SerializedSort[] => {
      if ("field" in sort) {
        const field = viewFieldOf(sort.field, input.schema);
        return field
          ? [
              {
                field: field.key,
                direction: sort.direction,
                ...(sort.empty ? { empty: sort.empty } : {}),
              },
            ]
          : [];
      }
      const value = input.resolve(`!var.${sort.variableId}`)?.value as
        { column?: unknown; direction?: unknown } | undefined;
      if (!value || typeof value !== "object") return [];
      const field = input.schema.find(
        (item) =>
          item.id === String(value.column).replace(/^data:field:/, "") ||
          item.key === String(value.column),
      );
      return field &&
        (value.direction === "ascending" || value.direction === "descending")
        ? [{ field: field.key, direction: value.direction }]
        : [];
    });
  const sorts = sortsOf(last);
  const grouped = queries.some((query) => query.groupBy || query.aggregates);

  // (`none` returned above: anything but `suffix` is the body tree.)
  if (serialization.kind !== "suffix") {
    const bodyless =
      method.toUpperCase() === "GET" || method.toUpperCase() === "HEAD";
    if (bodyless) warnings.push({ code: "GET_BODY" });
    const groups = queries
      .map((query) => bodyGroup(query.where))
      .filter((group) => group !== undefined);
    // Removing an oversized list from an OR can discard matching rows. Ask only for
    // raw pages, never a group, facet or totals calculated without the condition.
    const pageBody =
      page?.cursor !== undefined || serialization.pageSize !== undefined
        ? {
            ...(page?.cursor !== undefined ? { cursor: page.cursor } : {}),
            ...(serialization.pageSize !== undefined
              ? { limit: serialization.pageSize }
              : {}),
          }
        : undefined;
    if (
      warnings.some(({ code }) => code === "ONE_OF_LIMIT" || code === "PERIOD")
    )
      return {
        params,
        warnings,
        load: "all",
        ...(!bodyless
          ? { body: { ...(pageBody ? { page: pageBody } : {}), total: true } }
          : {}),
      };
    // (ADR-320 Decision 4 — the body does not go: a view with conditions · a sort · a grouping to
    //  carry is not the server's. Nothing is sent, every row loads and the chain runs here.)
    if (bodyless && (groups.length || sorts.length || grouped))
      return { params, warnings, load: "all" };
    // (ADR-291 Decision 6 — the chain's grouping · aggregates as the server runs them; a derived
    // view grouping a grouped view is one grouping here (the last query's). ADR-315 사용자 결정 4
    // — an aggregate the endpoint has not said it runs: the conditions go, the grouping runs here.)
    const unrun = grouped ? unrunAggregates(serialization, queries) : [];
    warnings.push(...unrun);
    const group =
      grouped && !unrun.length ? bodyGroupOf(queries, input.schema) : undefined;
    // (ADR-315 Phase 5 증분 5g — rows by key: `keys` beside `where`; the pinned rows' request is
    //  those rows only — no page cuts it.)
    const keyed = keys && (keys.only ? true : !!keys.except?.length);
    if (keyed && serialization.keyRows !== true)
      warnings.push({ code: "KEYS" });
    const keyField = keys
      ? (resolveField(input.schema, keys.field) ?? undefined)
      : undefined;
    const keysBody =
      keyed && serialization.keyRows === true
        ? {
            field: keys!.field,
            ...(keys!.only
              ? {
                  only: keys!.only.map((key) =>
                    fieldJson(keyField, keyFieldValue(keyField, key)),
                  ),
                }
              : {
                  except: keys!.except!.map((key) =>
                    fieldJson(keyField, keyFieldValue(keyField, key)),
                  ),
                }),
          }
        : undefined;
    // (ADR-315 Phase 5 증분 5g — a group's rows: `groupOf` beside `where` — the server's own
    //  grouping decides, values as the group query gave them.)
    if (groupOf && serialization.groupRows !== true)
      warnings.push({ code: "GROUP_OF" });
    const groupOfBody =
      groupOf && serialization.groupRows === true
        ? {
            by: groupOf.by,
            values: groupOf.values.map((value, index) =>
              fieldJson(
                resolveField(input.schema, groupOf.by[index]) ?? undefined,
                value,
              ),
            ),
          }
        : undefined;
    // (ADR-342 Decision 4 — a hierarchy's level: `childrenOf` beside `where` · `sort` · `page` —
    //  only an endpoint that declares `childRows` (or, for every level, `wholeTree`) is asked.)
    let childrenBody: Record<string, unknown> | undefined;
    if (childrenOf) {
      const declared =
        childrenOf.levels === "all"
          ? serialization.wholeTree === true
          : serialization.childRows === true;
      if (!declared) {
        warnings.push({ code: "CHILDREN_OF" });
        return { params, warnings, load: "all" };
      }
      const keyField =
        resolveField(input.schema, childrenOf.keyField) ?? undefined;
      childrenBody =
        childrenOf.levels === "all"
          ? { field: childrenOf.field, levels: "all" }
          : {
              field: childrenOf.field,
              parent:
                childrenOf.parent === null || childrenOf.parent === undefined
                  ? null
                  : fieldJson(
                      keyField,
                      keyFieldValue(keyField, childrenOf.parent),
                    ),
            };
    }
    // (ADR-320 사용자 결정 9 — a field's candidate values: `facet` beside `where` — no rows are
    //  asked for (no page · sort · total), the server counts the values the `where` keeps.)
    if (facet) {
      if (serialization.facets !== true) {
        warnings.push({ code: "FACET" });
        return { params, warnings, load: "all" };
      }
      return {
        params,
        body: {
          ...(groups.length
            ? {
                where:
                  groups.length === 1
                    ? groups[0]
                    : { op: "and", items: groups },
              }
            : {}),
          facet: {
            field: facet.field,
            ...(facet.search ? { search: facet.search } : {}),
            ...(facet.cursor !== undefined ? { cursor: facet.cursor } : {}),
          },
        },
        warnings,
        ...(unrun.length ? { load: "all" as const } : {}),
      };
    }
    return {
      params,
      body: {
        ...(keysBody ? { keys: keysBody } : {}),
        ...(groupOfBody ? { groupOf: groupOfBody } : {}),
        ...(childrenBody ? { childrenOf: childrenBody } : {}),
        ...(groups.length
          ? {
              where:
                groups.length === 1 ? groups[0] : { op: "and", items: groups },
            }
          : {}),
        // (ADR-315 Phase 2 — one entry is the object it always was; more are the list, in order.)
        ...(sorts.length === 1
          ? { sort: sorts[0] }
          : sorts.length
            ? { sort: sorts }
            : {}),
        ...(group ? { group } : {}),
        ...(pageBody && !keys?.only ? { page: pageBody } : {}),
        total: true,
      },
      warnings,
      ...(unrun.length ? { load: "all" as const } : {}),
    };
  }
  for (const query of queries) suffixGroup(query.where);
  const sortStyle = serialization.sortStyle ?? "pair";
  // (ADR-342 — an endpoint that takes no sort: it is not sent, and said.)
  if (sorts.length && sortStyle === "none")
    warnings.push({ code: "SORT_UNSENT" });
  else if (sorts.length) {
    // (ADR-315 Phase 2 — a flat format names one sort unless the endpoint says it takes a comma
    //  list (`multiSort` — json-server `_sort=a,b&_order=asc,desc`). The entries past the first of
    //  a format that does not are not sent, and said so: a page cut by one sort is not the page of
    //  two (리뷰 round 1 H1) — a Table's state never holds them (`catalogTableSortLimit`).)
    // (ADR-342 — `joined` is Spring `Pageable`'s: it takes every sort, one `sort=a,desc` each.)
    const sent =
      serialization.multiSort || sortStyle === "joined"
        ? sorts
        : sorts.slice(0, 1);
    if (sent.length < sorts.length) warnings.push({ code: "MULTI_SORT" });
    const dir = (sort: (typeof sorts)[number]) =>
      sort.direction === "descending" ? "desc" : "asc";
    if (sortStyle === "joined")
      for (const sort of sent)
        params.push([
          serialization.sortParam ?? "sort",
          `${sort.field},${dir(sort)}`,
        ]);
    else {
      params.push([
        serialization.sortParam ?? "_sort",
        sent.map((sort) => sort.field).join(","),
      ]);
      params.push([
        serialization.orderParam ?? "_order",
        sent.map(dir).join(","),
      ]);
    }
  }
  // (ADR-315 Phase 5 증분 5g — rows by key: a parameter a key, the endpoint's names — the pinned
  //  rows' request is those rows only, no page.)
  const keyField = keys
    ? (resolveField(input.schema, keys.field) ?? undefined)
    : undefined;
  const keyParam = keys?.only
    ? serialization.keyOnlyParam
    : serialization.keyExceptParam;
  const keyList = keys?.only ?? keys?.except ?? [];
  if (keys && (keys.only || keyList.length)) {
    if (!keyParam) warnings.push({ code: "KEYS" });
    else
      for (const key of keyList)
        params.push([
          keyParam,
          fieldText(keyField, keyFieldValue(keyField, key)),
        ]);
  }
  // (ADR-342 Decision 4 — a hierarchy's level as parameters: the parent's, the top's, or the
  //  whole tree's. An undeclared hierarchy is not asked: the rows are read whole.)
  if (childrenOf) {
    const unsent = () => {
      warnings.push({ code: "CHILDREN_OF" });
      return { params, warnings, load: "all" as const };
    };
    if (childrenOf.levels === "all") {
      if (!serialization.wholeTreeParam) return unsent();
      params.push([
        serialization.wholeTreeParam,
        serialization.wholeTreeValue ?? "true",
      ]);
    } else if (serialization.childTemplateField === childrenOf.field) {
      // (A `{{ parentKey }}` endpoint: the URL template carries the parent — no parameter here.)
    } else {
      const parentParam = serialization.childParentParams?.[childrenOf.field];
      const top = childrenOf.parent === null || childrenOf.parent === undefined;
      const topParam = serialization.childTopParam;
      if (top && topParam) {
        const value =
          typeof topParam.value === "string"
            ? topParam.value
            : topParam.value[childrenOf.field];
        if (value === undefined) return unsent();
        params.push([topParam.name, value]);
      } else if (!parentParam) return unsent();
      else if (top) {
        if (serialization.childTopValue !== undefined)
          params.push([parentParam, serialization.childTopValue]);
      } else {
        const keyField =
          resolveField(input.schema, childrenOf.keyField) ?? undefined;
        params.push([
          parentParam,
          fieldText(keyField, keyFieldValue(keyField, childrenOf.parent!)),
        ]);
      }
    }
  }
  // (ADR-342 §4.5 — the 「as of」 text: one parameter, the same in every request of the table.)
  if (items?.asOf !== undefined && serialization.asOfParam)
    params.push([serialization.asOfParam, items.asOf]);
  if (serialization.pageSize !== undefined && !(keys?.only && keyParam)) {
    params.push([
      serialization.pageParam ?? "_page",
      page?.cursor ?? String(serialization.pageBase ?? 1),
    ]);
    params.push([
      serialization.limitParam ?? "_limit",
      String(serialization.pageSize),
    ]);
  }
  if (groupOf) warnings.push({ code: "GROUP_OF" });
  // (ADR-320 사용자 결정 9 — a flat format names no candidate-values request.)
  if (facet) {
    warnings.push({ code: "FACET" });
    return { params, warnings, load: "all" };
  }
  // (ADR-291 Decision 6 — a flat parameter list has no grouping: every row, grouped here.)
  if (grouped) {
    warnings.push({ code: "GROUP" });
    return { params, warnings, load: "all" };
  }
  // (ADR-320 Decision 4 — a condition left out for its key: what was sent narrows the rows, the
  //  whole chain runs here over every one of them.)
  if (
    duplicate ||
    warnings.some(
      ({ code }) =>
        code === "ONE_OF_LIMIT" ||
        code === "PERIOD" ||
        (code === "COMPARISON" && serialization.suffixes !== undefined),
    )
  )
    return { params, warnings, load: "all" };
  return { params, warnings };
}

/**
 * ADR-315 사용자 결정 4 — the aggregates of a chain a `body` endpoint does not run: the ones added
 * after ADR-291's contract, unless the endpoint says it runs them (`extendedAggregates`).
 */
function unrunAggregates(
  serialization: EndpointQuerySerialization,
  queries: readonly ViewQuery[],
): SerializationWarning[] {
  // (A `suffix` format groups nothing (`GROUP`); `none` sends nothing.)
  if (serialization.kind === "suffix" || serialization.kind === "none")
    return [];
  const aggregates = queries.flatMap((query) => query.aggregates ?? []);
  return aggregates
    .filter((aggregate) => {
      // (ADR-342 §4.3 — an aggregate over a hierarchy's scope: only an endpoint that says it reads
      //  one (`treeAggregates`) is asked; else the scope would be dropped and the sum read every row.)
      if (aggregate.tree && serialization.treeAggregates !== true) return true;
      // (… a unit field's companions: only an endpoint that answers them (`unitStates`) — the
      //  counting `uniqueCount` · `valueCount` are theirs, not the extended aggregates' contract.)
      if (UNIT_COMPANION.test(aggregate.as))
        return serialization.unitStates !== true;
      if (aggregate.fn === "valueCount") return true;
      return (
        VIEW_EXTENDED_AGGREGATES.has(aggregate.fn) &&
        !serialization.extendedAggregates
      );
    })
    .map((aggregate) => ({
      code: "AGGREGATE" as const,
      aggregate: aggregate.as,
    }));
}
/** ADR-342 §4.3 — the result names of a unit field's companion aggregates. */
const UNIT_COMPANION = /^unit(Count|Min|Values|Rows):/;

/** The grouping the body carries: the last grouped query's keys and aggregates, by field key. */
function bodyGroupOf(
  queries: readonly ViewQuery[],
  schema: readonly ViewRunField[],
): SerializedViewGroup | undefined {
  const query = [...queries]
    .reverse()
    .find((item) => item.groupBy || item.aggregates);
  if (!query) return undefined;
  const keyOf = (path: DataFieldPath) => viewFieldOf(path, schema)?.key;
  return {
    by: (query.groupBy ?? [])
      .map(keyOf)
      .filter((key): key is string => key !== undefined),
    aggregates: (query.aggregates ?? []).map((aggregate) => {
      const field = aggregate.field && keyOf(aggregate.field);
      const by = aggregate.tree && keyOf(aggregate.tree.by);
      return {
        fn: aggregate.fn,
        ...(field ? { field } : {}),
        as: aggregate.as,
        ...(aggregate.tree && by
          ? { tree: { by, scope: aggregate.tree.scope } }
          : {}),
      };
    }),
  };
}

/**
 * ADR-320 Decision 4 — the parameter keys an endpoint's own URL carries: its query parameters' (a
 * load argument's too — it is in the request once given) and the ones written in its address. A
 * view's condition giving one of them would repeat the key (a server reads that as `or`), so it is
 * not sent (`serializeViewQueries` · `viewQueryLimits` `taken`). The keys are the endpoint's own —
 * no template is resolved to read them.
 */
export function endpointUrlKeys(endpoint: {
  baseUrl?: string;
  path?: string;
  queryParams?: readonly { key: string; value?: string }[];
}): string[] {
  const keys = (endpoint.queryParams ?? []).flatMap((param) =>
    param.key ? [param.key] : [],
  );
  const written = `${endpoint.baseUrl ?? ""}${endpoint.path ?? ""}`
    .split("?")[1]
    ?.split("#")[0];
  for (const part of written?.split("&") ?? []) {
    const name = part.split("=")[0] ?? "";
    if (!name) continue;
    try {
      keys.push(decodeURIComponent(name.replace(/\+/g, " ")));
    } catch {
      keys.push(name);
    }
  }
  return [...new Set(keys)];
}

/** Whether a view asks for other than the rows as they come (a condition · order · grouping). */
const asksOfRows = (query: ViewQuery): boolean =>
  query.where.items.length > 0 ||
  !!query.sort?.length ||
  !!query.groupBy?.length ||
  !!query.aggregates?.length;

/**
 * Whether a view is asked of every row loaded here (`load: "all"`) rather than sent. The tree line
 * of a Table's judgment reads this one too (`viewRunsHere`): a view that loads all while the tree
 * asks by parent would leave the children unread.
 */
export function viewRunsOverEveryRow(
  serialization: {
    readonly kind?: unknown;
    readonly childTemplateField?: unknown;
  },
  input: Parameters<typeof computedViewUses>[0],
): boolean {
  return serialization.kind === "none"
    ? typeof serialization.childTemplateField === "string" &&
        input.queries.some(asksOfRows)
    : computedViewUses(input).length > 0;
}

/**
 * What a format cannot carry of a view, whatever its variables hold (every condition taken as
 * applied) — the warnings the endpoint's format · a condition's authoring · a source change show
 * (Decision 6's three moments). The run (`serializeViewQueries`) reports the same codes for the
 * conditions that apply at the time.
 */
export function viewQueryLimits(
  serialization: EndpointQuerySerialization,
  input: Pick<ViewRunInput, "queries" | "schema"> &
    Partial<Pick<ViewRunInput, "references" | "periods">>,
  method = "GET",
  /** ADR-320 Decision 4 — the parameter keys the endpoint's own URL already has. */
  taken?: Iterable<string>,
): SerializationWarning[] {
  const warnings: SerializationWarning[] = [];
  if (serialization.kind === "none") return warnings;
  const sent = new Set<string>(taken ?? []);
  // (ADR-291 Decision 5 — a computed field anywhere: nothing of the view goes; that is the report.)
  const computed = computedViewUses(input);
  if (computed.length) return computed;
  const suffixes = serialization.suffixes ?? DEFAULT_QUERY_SUFFIXES;
  const asOfCondition = asOfConditionOf(input.queries, input.periods);
  const visit = (item: ViewCondition | ViewConditionGroup) => {
    if ("items" in item) {
      if (
        serialization.kind === "suffix" &&
        item.op === "or" &&
        item.items.length > 1
      ) {
        warnings.push({ code: "OR_GROUP", conditionId: item.id });
        warnOmittedPeriods(item, warnings);
        return;
      }
      item.items.forEach(visit);
      return;
    }
    // (ADR-343 — a period condition: a `body` endpoint takes it with `periodTimeZone`; a `suffix`
    //  endpoint only the as-of parameter's one `validAt`.)
    if (item.period !== undefined) {
      if (!input.periods?.some((period) => period.id === item.period))
        warnings.push({ code: "BROKEN", conditionId: item.id });
      else if (
        serialization.kind === "suffix"
          ? !(serialization.asOfParam && item.id === asOfCondition)
          : serialization.periodTimeZone !== true
      )
        warnings.push({ code: "PERIOD", conditionId: item.id });
      return;
    }
    if (serialization.kind === "suffix" && item.op === "withinNext") {
      warnings.push({ code: "PERIOD", conditionId: item.id });
      return;
    }
    // (A path through a reference is not a parameter, nor a body key — unless the endpoint says
    //  `referencePaths: dot` (ADR-342 Decision 6): then it is sent under its dotted key.)
    const dot = serialization.referencePaths === "dot";
    if (!dot && item.fields.some((path) => path.length > 1)) {
      warnings.push({ code: "REFERENCE_PATH", conditionId: item.id });
      return;
    }
    // (A path through a reference needs the references to resolve — the static check without them
    //  takes it as sendable rather than reporting a field that may be there.)
    const resolves = (path: DataFieldPath) =>
      !!viewFieldOf(path, input.schema, dot ? input.references : undefined) ||
      (dot && path.length > 1 && !input.references);
    if (item.fields.some((path) => !resolves(path))) {
      warnings.push({ code: "BROKEN", conditionId: item.id });
      return;
    }
    if (serialization.kind !== "suffix") return;
    if (item.id === VIEW_SEARCH_CONDITION && serialization.searchParam) return;
    if (item.fields.length > 1) {
      warnings.push({ code: "MULTI_FIELD", conditionId: item.id });
      return;
    }
    const carried =
      item.op === "between"
        ? suffixes.gte !== undefined && suffixes.lte !== undefined
        : suffixes[item.op] !== undefined;
    if (!carried) {
      warnings.push({
        code: "COMPARISON",
        conditionId: item.id,
        comparison: item.op,
      });
      return;
    }
    // (ADR-320 Decision 4 — a key the request already has: a repeated key reads as `or`.)
    const key = viewFieldOf(
      item.fields[0]!,
      input.schema,
      dot ? input.references : undefined,
    )?.key;
    if (key === undefined) return;
    const names =
      item.op === "between"
        ? [`${key}${suffixes.gte}`, `${key}${suffixes.lte}`]
        : [`${key}${suffixes[item.op]}`];
    if (names.some((name) => sent.has(name)))
      warnings.push({ code: "DUPLICATE_KEY", conditionId: item.id });
    else for (const name of names) sent.add(name);
  };
  for (const query of input.queries) {
    visit(query.where);
    // (ADR-291 Decision 6 — a body carries the grouping; a flat parameter list cannot.)
    if (serialization.kind === "suffix" && (query.groupBy || query.aggregates))
      warnings.push({ code: "GROUP" });
  }
  warnings.push(...unrunAggregates(serialization, input.queries));
  // (ADR-342 — an endpoint with no sort: a sort in the chain is not sent.)
  if (
    serialization.kind === "suffix" &&
    serialization.sortStyle === "none" &&
    input.queries.some((query) => query.sort?.length)
  )
    warnings.push({ code: "SORT_UNSENT" });
  if (
    serialization.kind !== "suffix" &&
    (method.toUpperCase() === "GET" || method.toUpperCase() === "HEAD")
  )
    warnings.push({ code: "GET_BODY" });
  return warnings;
}
