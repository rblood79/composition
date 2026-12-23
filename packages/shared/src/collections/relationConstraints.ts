import { viewTargetMatch, viewRunSchema } from "./view/evaluate";
import type {
  CatalogDataField,
  CollectionPeriod,
} from "../catalog/document/types";
import { periodSpanOf } from "./period";
import { fieldReferenceOf } from "./fieldReference";
import { formulaCellErrors } from "./formula/compute";
import { judgeHierarchy } from "./hierarchyRows";

export interface RelationConstraints {
  serverUnique?: boolean;
  required?: boolean;
  min?: number;
  max?: number;
  noOverlap?: string;
}
interface Source {
  id?: string;
  keyField?: string;
  schema?: readonly CatalogDataField[];
  periods?: readonly CollectionPeriod[];
  mockData?: readonly Record<string, unknown>[];
  runtimeData?: readonly Record<string, unknown>[];
  useMockData?: boolean;
  status?: string;
  referenceRows?: { rows?: readonly unknown[]; partial?: boolean };
}
export interface RelationDiagnostic {
  field: string;
  /**
   * The row the line is about — `at` says whose: the source table's own row (its key value), or the
   * target table's row (the key value a source row points at). `""` = no one row.
   */
  row: string;
  at: "source" | "target";
  /** Index in the exact source or target snapshot that produced this diagnostic. */
  index?: number;
  /** The target key field that owned the match (which may differ from the declared table key). */
  targetField?: string;
  status: "valid" | "violation" | "unknown";
  code:
    | "required"
    | "missing"
    | "ambiguous"
    | "minimum"
    | "maximum"
    | "overlap"
    | "period"
    | "complete"
    /** ADR-351 — rows of a hierarchy that are, one after another, their own parent. */
    | "cycle";
  /** `cycle` — the keys once around, and how many rows are in the loop or under it. */
  path?: readonly string[];
  count?: number;
}
const raw = (id: string) =>
  id.replace(/^data:collection:/, "").replace(/^data:field:/, "");
export function relationRowsSnapshot(source: Source) {
  const pending = source.status === "loading" || source.status === "error";
  return {
    rows:
      source.referenceRows?.rows ??
      (source.useMockData
        ? source.mockData
        : pending
          ? []
          : source.runtimeData) ??
      [],
    complete:
      !pending &&
      (source.referenceRows
        ? !!source.referenceRows.rows && !source.referenceRows.partial
        : source.useMockData === true),
  };
}
/** Observed violations are certain even in a partial response; absence and success are not. */
export function relationDiagnostics(
  source: Source,
  targets: readonly Source[],
  timeZone: string,
  /** The source's rows with their computed cells (`catalogRelationDiagnostics`), one for one. */
  prepared?: readonly unknown[],
): RelationDiagnostic[] {
  const result: RelationDiagnostic[] = [];
  const observed = relationRowsSnapshot(source);
  const own =
    prepared?.length === observed.rows.length
      ? { ...observed, rows: prepared }
      : observed;
  const fields = source.schema ?? [];
  for (const field of fields) {
    const reference = fieldReferenceOf(field);
    // (ADR-351 Decision 6 — a hierarchy is checked with no rule set: a parent that is not there, one
    //  key two rows hold, a loop.)
    const hierarchy = reference?.hierarchy;
    const rules = reference?.constraints ?? (hierarchy ? {} : undefined);
    if (!rules || !reference) continue;
    const emit = (
      row: string,
      code: RelationDiagnostic["code"],
      status: RelationDiagnostic["status"] = "violation",
      at: RelationDiagnostic["at"] = "source",
      index?: number,
      targetField?: string,
    ) =>
      result.push({
        field: field.id ?? field.key,
        row,
        at,
        code,
        status,
        ...(index !== undefined ? { index } : {}),
        ...(targetField !== undefined ? { targetField } : {}),
      });
    const target = targets.find(
      (t) => raw(t.id ?? "") === reference.collectionId,
    );
    const targetKey = target?.schema?.find(
      (f) => raw(f.id ?? f.key) === reference.keyField,
    );
    const targetRows = hierarchy
      ? own
      : target
        ? relationRowsSnapshot(target)
        : { rows: [], complete: false };
    const match = viewTargetMatch(
      { schema: viewRunSchema(target?.schema), rows: targetRows.rows },
      reference.keyField,
    );
    if (!match || !targetKey) {
      emit("", "missing", "unknown", "target");
      continue;
    }
    const aggregate =
      rules.min !== undefined || rules.max !== undefined || !!rules.noOverlap;
    const targetKeys = new Set<string>();
    const positions = new Map<unknown, number>();
    if (aggregate || rules.serverUnique) {
      for (const [index, item] of targetRows.rows.entries()) {
        const value = (item as Record<string, unknown>)?.[targetKey.key];
        if (value != null && value !== "") {
          targetKeys.add(String(value));
          if (aggregate) positions.set(item, index);
        }
      }
    }
    const emitTarget = (
      value: string,
      code: RelationDiagnostic["code"],
      status: RelationDiagnostic["status"],
      item: unknown,
    ) =>
      emit(
        value,
        code,
        status,
        "target",
        positions.get(item),
        targetKey.id ?? targetKey.key,
      );
    if (rules.serverUnique) {
      for (const value of targetKeys)
        if (match(value).kind === "ambiguous")
          emit(value, "ambiguous", "violation", "target");
    }
    // (One judgment with the screens' trees — `judgeHierarchy`.)
    const judged = hierarchy
      ? judgeHierarchy(
          own.rows,
          field.key,
          (row) => (row as Record<string, unknown> | null)?.[targetKey.key],
          (row) => !!formulaCellErrors(row)?.[field.key],
        )
      : undefined;
    for (const cycle of judged?.cycles ?? [])
      result.push({
        field: field.id ?? field.key,
        row: cycle.path[0]!,
        at: "source",
        index: cycle.rows[0]!,
        code: "cycle",
        status: "violation",
        path: cycle.path,
        count: cycle.affected,
      });
    const buckets = new Map<string, Record<string, unknown>[]>();
    const ownKey = fields.find((f) => f.id === source.keyField)?.key ?? "id";
    for (const [index, item] of own.rows.entries()) {
      const row = item as Record<string, unknown>;
      const id = String(row[ownKey] ?? "");
      const value = row[field.key];
      const link = judged?.links[index];
      // (A parent that could not be computed: not known to be a top row.)
      if (link === "unknown") {
        emit(id, "missing", "unknown", "source", index);
        continue;
      }
      if (value == null || value === "") {
        if (rules.required) emit(id, "required", "violation", "source", index);
        continue;
      }
      const valueKey = String(value);
      const kind = link
        ? link === "linked"
          ? "row"
          : link
        : match(valueKey).kind;
      if (kind !== "row") {
        emit(
          id,
          kind === "ambiguous" ? "ambiguous" : "missing",
          kind === "ambiguous" || targetRows.complete ? "violation" : "unknown",
          "source",
          index,
        );
        continue;
      }
      if (aggregate) {
        const bucket = buckets.get(valueKey) ?? [];
        bucket.push(row);
        buckets.set(valueKey, bucket);
      }
    }
    for (const value of aggregate ? targetKeys : []) {
      const matched = match(value);
      if (matched.kind !== "row") continue;
      const rows = buckets.get(value) ?? [];
      if (rules.max !== undefined && rows.length > rules.max)
        emitTarget(value, "maximum", "violation", matched.row);
      if (rules.min !== undefined && rows.length < rules.min)
        emitTarget(
          value,
          "minimum",
          own.complete ? "violation" : "unknown",
          matched.row,
        );
      if (rules.noOverlap) {
        const period = source.periods?.find((p) => p.id === rules.noOverlap);
        const start = fields.find((f) => f.id === period?.start)?.key;
        const end = fields.find((f) => f.id === period?.end)?.key;
        if (!period || !start || !end) {
          emitTarget(value, "period", "unknown", matched.row);
          continue;
        }
        const spans = rows.map((r) =>
          periodSpanOf(r[start], r[end], {
            timeZone,
            endIncluded: period.endIncluded,
          }),
        );
        if (spans.some((s) => typeof s === "string"))
          emitTarget(value, "period", "unknown", matched.row);
        const valid = spans
          .filter((s) => typeof s !== "string")
          .sort((a, b) => a.start - b.start);
        let lastEnd = -Infinity;
        for (const span of valid) {
          if (span.start < lastEnd) {
            emitTarget(value, "overlap", "violation", matched.row);
            break;
          }
          lastEnd = Math.max(lastEnd, span.end);
        }
      }
    }
    if (!own.complete || !targetRows.complete) emit("", "complete", "unknown");
    else if (!result.some((r) => r.field === (field.id ?? field.key)))
      emit("", "complete", "valid");
  }
  return result;
}
