/**
 * A rule value that names where it comes from (the panel's 「값 고르기」 — Figma · Framer bind a
 * property to a source instead of typing a token). The whole value is a reference, so it keeps its
 * type (a row is an object, keys are an array):
 *
 * - `!event.<arg>[.<path>]` — the RAC callback's argument (`eventArgs` — `keys` · `value` · `formData` …)
 * - `!item.<arg>[.<path>]` — the item the key argument names in the owner's bound collection
 *   (`useListData.getItem(key)`): one item for `key` or a single selection, else the items
 * - `!var.<variableId>[.<path>]` — a variable's current value
 * - `!params.<name>[.<path>]` — a shown route's `:name` value (ADR-343 — a rule and a view read it)
 * - `!row.<fieldId>[.<targetFieldId>]` — a field of the item around a list (ADR-343 — a view's
 *   condition value only: a rule has no such item, the reference stays unresolved there)
 *
 * An item's path may go on past a reference field's value (`!item.key.team.name` — ADR-338): the
 * target row's field. An item itself is always the stored row — no reference cell is in it.
 *
 * Anything else is itself (a literal). A path reads into an object; on a list it reads each item.
 */
import {
  viewMatchedRow,
  type ViewTargetMatch,
} from "../collections/view/evaluate";
export type RuleValueRef =
  | { from: "event"; arg: string; path: readonly string[] }
  | { from: "item"; arg: string; path: readonly string[] }
  | { from: "var"; variableId: string; path: readonly string[] }
  | { from: "params"; name: string; path: readonly string[] }
  | { from: "row"; field: string; path: readonly string[] };

const PREFIXES = {
  event: "!event.",
  item: "!item.",
  var: "!var.",
  params: "!params.",
  row: "!row.",
} as const;

/** The kinds a view's condition value may hold (a view runs outside any event). */
export const VIEW_VALUE_REF_KINDS: ReadonlySet<RuleValueRef["from"]> = new Set([
  "var",
  "params",
  "row",
]);

/** The reference a rule value stores, or undefined for a literal. */
export function parseRuleValueRef(value: unknown): RuleValueRef | undefined {
  if (typeof value !== "string") return undefined;
  for (const from of ["event", "item", "var", "params", "row"] as const) {
    const prefix = PREFIXES[from];
    if (!value.startsWith(prefix)) continue;
    const [head, ...path] = value.slice(prefix.length).split(".");
    if (!head) return undefined;
    if (from === "var") return { from, variableId: head, path };
    if (from === "params") return { from, name: head, path };
    if (from === "row") return { from, field: head, path };
    return { from, arg: head, path };
  }
  return undefined;
}

/** A reference as the rule value it is stored as. */
export function formatRuleValueRef(ref: RuleValueRef): string {
  const head =
    ref.from === "var"
      ? ref.variableId
      : ref.from === "params"
        ? ref.name
        : ref.from === "row"
          ? ref.field
          : ref.arg;
  return [`${PREFIXES[ref.from]}${head}`, ...ref.path].join(".");
}

/** The argument names whose value is a collection key (`!item.<arg>` reads their items). */
export const KEY_EVENT_ARGS: ReadonlySet<string> = new Set(["key", "keys"]);

/** Whether `!item.<arg>` reads one item: a `key`, or the keys of a single selection. */
export const itemRefIsSingle = (arg: string, singleSelection: boolean) =>
  arg === "key" || singleSelection;

export interface RuleItemReferences {
  /**
   * What a reference field's value finds among the target's rows (ADR-347 — the one rule,
   * `viewTargetMatch`). `over` = the target's value stands over the item's own flat one (a 「Page」
   * field). Undefined = not a reference field.
   */
  targetOf(
    field: string,
  ):
    { over: boolean; matchOf: (value: unknown) => ViewTargetMatch } | undefined;
  /** The field holding an item's child items (they are rows of the same collection). */
  readonly childrenKey?: string;
}

/** What a rule value reads when the rule runs. */
export interface RuleValueEnv {
  /** The RAC callback's arguments by name (`DispatchContext.event`). */
  event?: Readonly<Record<string, unknown>>;
  /**
   * The owner's bound collection items the keys name (`getItem`, in key order; `"all"` = every
   * item); undefined = the owner shows no bound collection.
   */
  itemsOf?: (keys: readonly string[] | "all") => readonly unknown[] | undefined;
  /** The owner's collection's reference fields, as an item's path reads past them (ADR-338). */
  itemReferences?: RuleItemReferences;
  /** The owner's `selectionMode` is `single` (its `keys` name one item). */
  singleSelection?: boolean;
  /** A variable's current value; undefined = no such variable. */
  readVariable?: (variableId: string) => { value: unknown } | undefined;
  /** ADR-343 — the shown route's params (`!params.<name>`); undefined = no route (the Canvas). */
  params?: Readonly<Record<string, string>>;
}

export type RuleValueResult =
  { ok: true; value: unknown } | { ok: false; reason: string };

/** RAC's `Selection` (a Set, `"all"`) and keys as plain data — a variable holds no Set. */
function plain(value: unknown): unknown {
  return value instanceof Set ? [...value].map(String) : value;
}

function readPath(value: unknown, path: readonly string[]): unknown {
  if (!path.length) return value;
  if (Array.isArray(value)) return value.map((item) => readPath(item, path));
  if (value === null || value === undefined || typeof value !== "object")
    return undefined;
  const [segment, ...rest] = path;
  return readPath((value as Record<string, unknown>)[segment!], rest);
}

/**
 * ADR-338 Decision 5 — a path in an item: the stored row walked as `readPath` does, and where the
 * path goes on past a reference field's value the target row's field (one step). The row's own flat
 * value of the whole rest (`team.name` an API sent) is read first — a list's cell shows that one.
 */
function readItemPath(
  item: unknown,
  path: readonly string[],
  references: RuleItemReferences,
): unknown {
  if (!path.length) return item;
  if (Array.isArray(item))
    return item.map((row) => readItemPath(row, path, references));
  if (item === null || item === undefined || typeof item !== "object")
    return undefined;
  const record = item as Record<string, unknown>;
  const [segment, ...rest] = path;
  const value = record[segment!];
  if (!rest.length) return value;
  const reference = references.targetOf(segment!);
  const flat = path.join(".");
  if (flat in record && !reference?.over) return record[flat];
  if (reference && (value === null || typeof value !== "object")) {
    const match = reference.matchOf(value);
    // (ADR-347 Decision 2 — a key more than one target row holds: the Do stops with the reason.)
    if (match.kind === "ambiguous") throw new AmbiguousItemKey(String(value));
    return readPath(viewMatchedRow(match), rest);
  }
  return segment === references.childrenKey
    ? readItemPath(value, rest, references)
    : readPath(value, rest);
}

const keysOf = (value: unknown): readonly string[] | "all" =>
  value === "all"
    ? "all"
    : value instanceof Set || Array.isArray(value)
      ? [...value].map(String)
      : value === null || value === undefined || value === ""
        ? []
        : [String(value)];

/** A rule value as the rule's run reads it: a reference resolved, a literal itself. */
export function resolveRuleValue(
  value: unknown,
  env: RuleValueEnv | undefined,
): RuleValueResult {
  const ref = parseRuleValueRef(value);
  if (!ref) return { ok: true, value };
  if (ref.from === "var") {
    const read = env?.readVariable?.(ref.variableId);
    if (!read) return { ok: false, reason: `변수 없음: ${ref.variableId}` };
    return { ok: true, value: readPath(read.value, ref.path) };
  }
  if (ref.from === "params") {
    const params = env?.params;
    if (!params || !(ref.name in params))
      return { ok: false, reason: `경로 값 없음: ${ref.name}` };
    return { ok: true, value: readPath(params[ref.name], ref.path) };
  }
  // (`!row` is the item around a list — a view's, not a rule's: there is no such item here.)
  if (ref.from === "row")
    return {
      ok: false,
      reason: `규칙에서 읽을 수 없는 참조: ${String(value)}`,
    };
  const event = env?.event;
  if (!event || !(ref.arg in event))
    return { ok: false, reason: `이벤트 인자 없음: ${String(value)}` };
  const raw = plain(event[ref.arg]);
  if (ref.from === "event") return { ok: true, value: readPath(raw, ref.path) };
  const items = env?.itemsOf?.(keysOf(raw));
  if (!items)
    return {
      ok: false,
      reason: `항목을 찾을 데이터 연결 없음: ${String(value)}`,
    };
  const picked = itemRefIsSingle(ref.arg, env?.singleSelection ?? false)
    ? (items[0] ?? null)
    : items;
  if (!env?.itemReferences)
    return { ok: true, value: readPath(picked, ref.path) };
  try {
    return {
      ok: true,
      value: readItemPath(picked, ref.path, env.itemReferences),
    };
  } catch (error) {
    if (!(error instanceof AmbiguousItemKey)) throw error;
    // (The Cascader's refusal has the same shape — 「여러 항목이 가진 key」.)
    return { ok: false, reason: `여러 행이 가진 key: ${error.key}` };
  }
}

/** ADR-347 — an item path past a reference whose value more than one target row holds. */
class AmbiguousItemKey extends Error {
  constructor(readonly key: string) {
    super(`ambiguous reference key: ${key}`);
  }
}
