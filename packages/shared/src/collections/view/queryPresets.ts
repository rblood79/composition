/**
 * ADR-342 Decision 6 — server-kind presets for an endpoint's query format: choosing 「Spring Data」
 * in the Data panel fills the parameter names · the page base · the sort style · the response paths
 * a Spring server takes in one go. Only what the server certainly takes is filled — page · size ·
 * sort — never the filter comparisons (`suffixes: {}`, 사용자 결정 12: a stock `findAll(Pageable)`
 * ignores a field condition and would answer rows the view filtered out). The panel offers the usual
 * comparisons as suggestions the author turns on. Offline: a table in the bundle, no network · AI
 * (HC6). The serializer does not import this — only the panel and the import read it; a request is
 * made of the values written into `querySerialization`, never of the preset's name.
 */
import type { EndpointQuerySerialization } from "./serialize";

export const QUERY_PRESET_IDS = [
  "jsonServer",
  "springPageable",
  "springQuerydsl",
  "egov",
  "jsonBody",
] as const;
export type QueryPresetId = (typeof QUERY_PRESET_IDS)[number];

/** The response paths a preset fills (`""` clears one — the endpoint's `responseMapping`). */
export interface QueryPresetPaths {
  dataPath?: string;
  totalPath?: string;
  lastPath?: string;
  cursorPath?: string;
}

interface QueryPreset {
  /** The keys it writes. */
  readonly set: Readonly<Partial<EndpointQuerySerialization>>;
  /** The keys of another server kind's it takes away (so a switch leaves nothing behind). */
  readonly clear: readonly (keyof EndpointQuerySerialization)[];
  readonly paths?: QueryPresetPaths;
}

/** Every setting a preset may write — a preset clears the ones it does not set. */
const PRESET_KEYS = [
  "suffixes",
  "sortStyle",
  "sortParam",
  "orderParam",
  "pageParam",
  "limitParam",
  "pageSize",
  "pageBase",
  "referencePaths",
  "listStyle",
  "oneOfLimit",
] as const satisfies readonly (keyof EndpointQuerySerialization)[];

const SPRING: QueryPreset = {
  set: {
    kind: "suffix",
    // (사용자 결정 12 — an empty object: no comparison is a parameter. Never `undefined` — that
    //  reads the json-server table.)
    suffixes: {},
    oneOfLimit: 100,
    sortStyle: "joined",
    sortParam: "sort",
    pageParam: "page",
    limitParam: "size",
    pageBase: 0,
    pageSize: 20,
  },
  clear: PRESET_KEYS.filter(
    (key) =>
      ![
        "suffixes",
        "oneOfLimit",
        "sortStyle",
        "sortParam",
        "pageParam",
        "limitParam",
        "pageBase",
        "pageSize",
      ].includes(key),
  ),
  // (`Page`: `content` · `totalElements` · `last`. `number` is the page, not a cursor — cleared.)
  paths: {
    dataPath: "content",
    totalPath: "totalElements",
    lastPath: "last",
    cursorPath: "",
  },
};

export const QUERY_PRESETS: Readonly<Record<QueryPresetId, QueryPreset>> = {
  // (Today's default: no new setting — the request is byte for byte the one before, HC5.)
  jsonServer: {
    set: { kind: "suffix" },
    // (The page size is the author's own — it stays.)
    clear: PRESET_KEYS.filter((key) => key !== "pageSize"),
    paths: { lastPath: "" },
  },
  springPageable: SPRING,
  springQuerydsl: SPRING,
  // (eGovFrame `ComDefaultVO`: `pageIndex` from 1, `pageUnit` 10 — its own `pageSize` is the page
  //  number strip's length, never sent. No sort parameter. Response shapes differ per template, so
  //  no response path is filled — U6.)
  egov: {
    set: {
      kind: "suffix",
      suffixes: {},
      oneOfLimit: 100,
      sortStyle: "none",
      pageParam: "pageIndex",
      limitParam: "pageUnit",
      pageBase: 1,
      pageSize: 10,
    },
    clear: PRESET_KEYS.filter(
      (key) =>
        ![
          "suffixes",
          "oneOfLimit",
          "sortStyle",
          "pageParam",
          "limitParam",
          "pageBase",
          "pageSize",
        ].includes(key),
    ),
    paths: { lastPath: "" },
  },
  // (An Oracle `IN` list holds 1,000.)
  jsonBody: {
    set: { kind: "body", oneOfLimit: 1000 },
    clear: PRESET_KEYS.filter((key) => key !== "oneOfLimit"),
    paths: { lastPath: "" },
  },
};

/** A format with a preset's settings written over it (the keys it does not name stay as they are). */
export function applyQueryPreset(
  format: EndpointQuerySerialization,
  id: QueryPresetId,
): { querySerialization: EndpointQuerySerialization; paths: QueryPresetPaths } {
  const preset = QUERY_PRESETS[id];
  const next: Record<string, unknown> = { ...format };
  for (const key of preset.clear) delete next[key];
  Object.assign(next, preset.set, { preset: id });
  return {
    querySerialization: next as unknown as EndpointQuerySerialization,
    paths: preset.paths ?? {},
  };
}

/** Blank OpenAPI parameters must not precede the values the preset sends. Keep authored values. */
export function queryPresetParams<T extends { key: string; value: string }>(
  params: readonly T[],
  format: EndpointQuerySerialization,
): T[] {
  const sent = [
    format.pageParam,
    format.limitParam,
    format.sortParam,
    format.orderParam,
  ];
  return params.filter(({ key, value }) => value !== "" || !sent.includes(key));
}

/**
 * A response mapping after a switch from one server kind to another: the paths the new kind sets are
 * written, and the ones the old kind had set and the author did not change (still its value) are
 * taken away — a json-server answer is a bare array, so Spring's `content` left behind reads no
 * row. A path the author wrote themselves stays.
 */
export function queryPresetMapping(
  mapping: Readonly<Record<string, unknown>>,
  previous: QueryPresetId | undefined,
  next: QueryPresetId,
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...mapping };
  const before = previous ? (QUERY_PRESETS[previous].paths ?? {}) : {};
  for (const [key, value] of Object.entries(before))
    if (value && out[key] === value) delete out[key];
  for (const [key, value] of Object.entries(QUERY_PRESETS[next].paths ?? {})) {
    if (value) out[key] = value;
    else delete out[key];
  }
  return out;
}

/**
 * The comparisons · parameters a server kind usually takes, offered beside the preset — never
 * filled by it (사용자 결정 12). The author turns on what the endpoint really takes.
 */
export interface QueryPresetSuggestion {
  readonly id: string;
  /** What turning it on writes. */
  readonly patch: Partial<EndpointQuerySerialization>;
}
export function queryPresetSuggestions(
  id: QueryPresetId | undefined,
): readonly QueryPresetSuggestion[] {
  switch (id) {
    case "springQuerydsl":
      return [
        // (`@QuerydslPredicate` binds `?status=OPEN` as 「equals」 and a repeated key as 「in」.)
        {
          id: "querydslComparisons",
          patch: { suffixes: { equals: "", oneOf: "" } },
        },
        // (A nested path `?team.name=` binds when the entity has it — U8.)
        { id: "querydslReferencePaths", patch: { referencePaths: "dot" } },
      ];
    case "egov":
      return [{ id: "egovSearch", patch: { searchParam: "searchKeyword" } }];
    default:
      return [];
  }
}

/**
 * What an OpenAPI operation's query parameters (and its response schema's top-level keys) say of the
 * server kind — a suggestion to pick, never applied by itself (HC6). `undefined` = no suggestion.
 */
export function queryPresetOfOperation(operation: {
  queryParams: readonly string[];
  responseKeys?: readonly string[];
}): { id: QueryPresetId; paths: QueryPresetPaths } | undefined {
  const names = new Set(operation.queryParams);
  const keys = new Set(operation.responseKeys ?? []);
  if (
    (names.has("page") && names.has("size")) ||
    // (springdoc without `@ParameterObject` shows `Pageable` as one object parameter.)
    names.has("pageable")
  ) {
    const paths: QueryPresetPaths = {};
    if (keys.has("totalElements")) paths.totalPath = "totalElements";
    else if (keys.has("page")) paths.totalPath = "page.totalElements";
    if (keys.has("last")) paths.lastPath = "last";
    return { id: "springPageable", paths };
  }
  if (
    names.has("pageIndex") &&
    (names.has("pageUnit") || names.has("recordCountPerPage"))
  )
    return { id: "egov", paths: {} };
  return undefined;
}
