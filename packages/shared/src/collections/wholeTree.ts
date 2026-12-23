/**
 * ADR-342 §4.7 · ADR-351 Decision 7 — the whole hierarchy of an endpoint that answers by parent, read
 * by one walk for the Preview session and the Builder's 「Read all」: with 「every level at once」 one
 * request, else the top level, then each parent that says it has children, level by level, a few at a
 * time. The end of one level's pages proves that level only — the rows are every row when their
 * number is the endpoint's own count of them (or, for every level at once, its pages say they
 * ended). A number short of it (a loop · a branch not reached · a key that is twice) fails.
 */
import type { ApiEndpointDefinition } from "../types/collection.types";
import {
  endpointReadsTemplate,
  loadCollectionEndpoint,
  type EndpointFetch,
  type EndpointTemplateResolver,
} from "./executeCollectionEndpoint";
import { collectionHierarchies, fieldHierarchy } from "./hierarchy";
import { endpointAnswerComplete } from "./wholeRead";
import { VIEW_LOCAL_LOAD_CAP } from "./view/loadCap";
import { viewRunSchema } from "./view/evaluate";
import { endpointUrlKeys, serializeViewQueries } from "./view/serialize";
import {
  CATALOG_BODY_FORMAT,
  catalogTreeLoad,
  type CatalogTableRowService,
} from "../catalog/runtime/tableStateQuery";

/** The requests a whole hierarchy may take to read (pages · parents), past it: refused. */
export const TREE_LOCAL_LOAD_REQUEST_CAP = 1000;
/**
 * How many are asked for at once — a browser's HTTP/1.1 connections to a host (6); more would only
 * wait in its queue.
 */
export const CATALOG_GROUP_REQUESTS_AT_ONCE = 6;
/** Runs loads at most `size` at a time, the rest in the order asked. */
export function catalogRequestSlots(
  size: number,
): <T>(load: () => Promise<T>) => Promise<T> {
  let running = 0;
  const waiting: (() => void)[] = [];
  return async (load) => {
    if (running < size) running += 1;
    else await new Promise<void>((resume) => waiting.push(resume));
    try {
      return await load();
    } finally {
      // (The slot passes to the next one waiting, else it frees.)
      const next = waiting.shift();
      if (next) next();
      else running -= 1;
    }
  };
}

type Row = Record<string, unknown>;
type Schema = Parameters<typeof collectionHierarchies>[0];

/** The hierarchy a walk follows: its parent, its own 「has children」, whether rows carry the parent. */
export interface TreeWalkLoad {
  readonly field: string;
  readonly hasChildren?: string;
  readonly parentFromRequest?: boolean;
}
export type TreeWalkFailure =
  | "incomplete"
  | "treeRequestCap"
  | "treeMismatch"
  | "treeUncounted"
  | "treeTopCollision"
  | "treeTemplateUndeclared"
  | "treeHierarchyUnmapped";

/**
 * A level's rows whose parent the server does not send take the one asked for, before they are
 * checked and indexed. A parent the server does send is left (and checked).
 */
export function withAskedParent<T extends Row>(
  rows: readonly T[],
  field: string,
  parent: unknown,
): T[] {
  return rows.map((row) =>
    row[field] === undefined || row[field] === null || row[field] === ""
      ? { ...row, [field]: parent }
      : row,
  );
}

/** The parent key text that asks the top level (`childTopValue`), when a format has one. */
export function reservedTopOf(
  format: ApiEndpointDefinition["querySerialization"],
): string | undefined {
  return format?.childTopParam === undefined &&
    typeof format?.childTopValue === "string"
    ? format.childTopValue
    : undefined;
}

/**
 * The hierarchy a read with no screen follows (the Builder's 「Read all」): an address with the parent
 * in it answers the one it names; a body asks for any, so the first the table declares; a parameter
 * format the first it maps. A computed parent is none a server knows.
 */
export function treeLoadWithoutScreen(
  schema: Schema,
  endpoint: ApiEndpointDefinition,
): TreeWalkLoad | { readonly refuse: TreeWalkFailure } {
  const format = endpoint.querySerialization;
  const template = endpointReadsTemplate(endpoint, "parentKey");
  if (template && typeof format?.childTemplateField !== "string")
    return { refuse: "treeTemplateUndeclared" };
  const declared = collectionHierarchies(schema).filter(
    (item) => !item.computed,
  );
  let field: string | undefined;
  if (template) field = format?.childTemplateField as string | undefined;
  else if (format?.kind === "suffix") {
    const first = Object.keys(format.childParentParams ?? {})[0];
    const load = catalogTreeLoad({
      remote: true,
      format,
      hierarchy: { parentField: first ?? "", nested: false },
    } as unknown as CatalogTableRowService);
    field = load && "field" in load ? load.field : undefined;
  } else field = declared[0]?.key;
  const served = fieldHierarchy(schema, field);
  if (!served || served.computed) return { refuse: "treeHierarchyUnmapped" };
  return {
    field: served.key,
    ...(served.childFlag ? { hasChildren: served.childFlag.key } : {}),
    ...(served.parentFromRequest ? { parentFromRequest: true } : {}),
  };
}

export type TreeWalk =
  | {
      readonly rows: Row[];
      /** Known to be every row; else only what came. */
      readonly complete: boolean;
      readonly requests: number;
    }
  | { readonly failed: TreeWalkFailure; readonly requests: number };

export async function readTreeWhole(options: {
  endpoint: ApiEndpointDefinition;
  load: TreeWalkLoad;
  schema: Schema;
  /** The declared key's field (a request names it) and a row's key. */
  keyField?: string;
  keyOf: (row: Row) => string | number | undefined;
  signal: AbortSignal;
  resolve: (
    cursor: string | undefined,
    parentKey: string | undefined,
  ) => EndpointTemplateResolver;
  rowsOf: (items: unknown) => Row[] | Promise<Row[]>;
  fetcher?: EndpointFetch;
  /** The read is still wanted (a newer one of the collection has not started). */
  latest?: () => boolean;
}): Promise<TreeWalk> {
  const { endpoint, load, keyOf, keyField } = options;
  const latest = options.latest ?? (() => true);
  const format = endpoint.querySerialization;
  const whole =
    format?.kind === CATALOG_BODY_FORMAT
      ? format.wholeTree === true
      : !!format?.wholeTreeParam;
  if (!whole && !endpoint.responseMapping?.treeCountPath)
    return { failed: "treeUncounted", requests: 0 };
  let requests = 0;
  let failed: TreeWalkFailure | undefined;
  const collected = new Map<string, Row>();
  const reserved = reservedTopOf(format);
  const schema = viewRunSchema(
    options.schema as Parameters<typeof viewRunSchema>[0],
  );
  const extraAt = (childrenOf: object, cursor: string | undefined) => {
    if (!format || format.kind === "none") return {};
    const asked = serializeViewQueries(
      format,
      { queries: [], schema, resolve: () => undefined },
      endpoint.method,
      cursor === undefined ? undefined : { cursor },
      { childrenOf } as never,
      endpointUrlKeys(endpoint),
    );
    return asked.load === "all"
      ? undefined
      : {
          extra: {
            query: asked.params,
            ...(asked.body ? { body: asked.body } : {}),
          },
        };
  };
  const ask = async (target: { parent: string | null } | { levels: "all" }) => {
    const parentKey =
      "parent" in target ? (target.parent ?? undefined) : undefined;
    const childrenOf = {
      field: load.field,
      ...target,
      ...("parent" in target && keyField ? { keyField } : {}),
    };
    const first = extraAt(childrenOf, undefined);
    if (!first) {
      failed ??= "treeHierarchyUnmapped";
      return undefined;
    }
    const rows: Row[] = [];
    let total: number | undefined;
    let treeCount: number | undefined;
    let cursor: string | undefined;
    do {
      // (One reservation per page, made before it is sent and shared by every branch.)
      if (failed || !latest()) break;
      if (requests >= TREE_LOCAL_LOAD_REQUEST_CAP) {
        failed = "treeRequestCap";
        break;
      }
      requests += 1;
      const answer = await loadCollectionEndpoint(
        endpoint,
        options.signal,
        options.resolve(cursor, parentKey),
        cursor,
        (cursor === undefined ? first : (extraAt(childrenOf, cursor) ?? first))
          .extra,
        options.fetcher,
      );
      rows.push(...(await options.rowsOf(answer.items)));
      if (answer.total !== undefined) total = answer.total;
      if (answer.treeCount !== undefined) treeCount = answer.treeCount;
      if (cursor !== undefined && cursor === answer.cursor) break;
      cursor = answer.cursor;
    } while (cursor !== undefined && rows.length < VIEW_LOCAL_LOAD_CAP);
    // (Pages left unread — a limit · a cursor that stands still.)
    if (!latest() || cursor !== undefined) failed ??= "incomplete";
    if (failed) return undefined;
    if (total !== undefined && rows.length !== total) {
      failed = "treeMismatch";
      return undefined;
    }
    const level =
      load.parentFromRequest && parentKey !== undefined
        ? withAskedParent(rows, load.field, parentKey)
        : rows;
    for (const row of level) {
      const key = keyOf(row);
      if (key === undefined || collected.has(String(key))) {
        failed = "treeMismatch";
        return undefined;
      }
      // (The reserved top value as a row's key: the top and that row's children are one request.)
      if (reserved !== undefined && String(key) === reserved) {
        failed = "treeTopCollision";
        return undefined;
      }
      collected.set(String(key), row);
    }
    return { rows: level, total, treeCount };
  };
  let complete = true;
  if (whole) {
    const all = await ask({ levels: "all" });
    if (all?.treeCount !== undefined && collected.size !== all.treeCount)
      failed = "treeMismatch";
    complete =
      all?.treeCount !== undefined ||
      endpointAnswerComplete(endpoint, undefined, all?.total, collected.size);
    // (Every level at once names no parent asked for: rows that do not say theirs prove no tree —
    //  one without the field, or not one row with a parent: an empty value a server that never
    //  sends the parent writes for every row reads the same as 「all at the top」.)
    if (load.parentFromRequest && collected.size) {
      const parents = [...collected.values()].map((row) => row[load.field]);
      if (
        parents.includes(undefined) ||
        parents.every((parent) => parent === null || parent === "")
      )
        complete = false;
    }
  } else {
    const top = await ask({ parent: null });
    if (top && top.treeCount === undefined) failed ??= "treeUncounted";
    const atOnce = catalogRequestSlots(CATALOG_GROUP_REQUESTS_AT_ONCE);
    let level = top?.rows ?? [];
    while (level.length && !failed) {
      const next: Row[] = [];
      await Promise.all(
        level.map((row) =>
          atOnce(async () => {
            if (failed) return;
            const says = load.hasChildren ? row[load.hasChildren] : true;
            if (!(says === true || says === "true" || says === 1)) return;
            const got = await ask({ parent: String(keyOf(row)) });
            if (got) next.push(...got.rows);
          }),
        ),
      );
      level = next;
    }
    if (!failed && collected.size !== top?.treeCount) failed = "treeMismatch";
  }
  return failed
    ? { failed, requests }
    : { rows: [...collected.values()], complete, requests };
}
