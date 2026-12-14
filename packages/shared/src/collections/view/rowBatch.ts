/**
 * ADR-343 Phase 2 후속 — the answer of one request for many items (`<field> oneOf [values]`) split
 * back into each item's own rows. The server's answer is a superset the field's value says apart;
 * each item's rows are then the ones its own view keeps (the same evaluator that judges the view
 * anywhere — a condition the server did not carry is judged here, so the list is never wider than
 * the item's own request would have answered).
 */
import { resolveField } from "../resolveBoundCollection";
import { fieldReferenceOf } from "../fieldReference";
import { runViewQueries, type ViewRunInput } from "./evaluate";

/** A value a text compare keeps apart from every other: plain id-like text, or a number. */
export function rowBatchValueIsPlain(value: unknown): value is string | number {
  return typeof value === "number"
    ? Number.isFinite(value)
    : typeof value === "string" && /^[A-Za-z0-9_.:-]+$/.test(value);
}

/**
 * The key rows of one value share: a text compares as the default `base` sensitivity does (case ·
 * accents apart), a number by its value. A superset of what `equals` keeps for a plain value.
 */
function bucketKey(value: unknown): string {
  if (typeof value === "number") return `n${value}`;
  if (typeof value === "string") {
    const asNumber = value.trim() !== "" ? Number(value) : Number.NaN;
    return Number.isFinite(asNumber)
      ? `n${asNumber}`
      : `s${value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()}`;
  }
  return `x${String(value)}`;
}

export interface RowBatchMember {
  /** The item's value (what its `equals` condition compares). */
  readonly value: string | number;
  /** Its own view as the run reads it (`queries` · `resolve` · clock). */
  readonly input: ViewRunInput;
}

/**
 * One list of rows per member, in the answer's order: the rows whose field can equal its value
 * (an index by value — not a pass over every row for every item), then judged by its view's
 * conditions (the sort is not run again — the server's order stays).
 */
export function splitRowBatch(
  rows: readonly unknown[],
  fieldRef: string,
  members: readonly RowBatchMember[],
): (readonly unknown[])[] {
  // A reference joins by its stored key (viewTargetRowOf). Text comparison folds
  // distinct keys such as e1/E1 or 1/01 into the same bucket.
  const field = resolveField(members[0]?.input.schema, fieldRef);
  const fieldKey = field?.key ?? fieldRef;
  const keyOf = fieldReferenceOf(field) ? String : bucketKey;
  const index = new Map<string, unknown[]>();
  for (const row of rows) {
    if (row === null || typeof row !== "object") continue;
    const cell = (row as Record<string, unknown>)[fieldKey];
    // (`equals` passes on any element of an array cell: the row is in each element's bucket.)
    const keys = new Set(
      (Array.isArray(cell) ? cell : [cell])
        .filter((one) => one !== undefined && one !== null && one !== "")
        .map(keyOf),
    );
    for (const key of keys) {
      const held = index.get(key);
      if (held) held.push(row);
      else index.set(key, [row]);
    }
  }
  return members.map((member) => {
    const candidates = index.get(keyOf(member.value)) ?? [];
    if (!candidates.length) return candidates;
    return runViewQueries(candidates, {
      ...member.input,
      queries: member.input.queries.map(({ where }) => ({ where })),
    }).rows;
  });
}
