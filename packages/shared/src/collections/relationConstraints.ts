import { viewTargetMatch, viewRunSchema } from "./view/evaluate";
import type {
  CatalogDataField,
  CollectionPeriod,
} from "../catalog/document/types";
import { periodSpanOf } from "./period";
import { fieldReferenceOf } from "./fieldReference";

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
  row: string;
  status: "valid" | "violation" | "unknown";
  code:
    | "required"
    | "missing"
    | "ambiguous"
    | "minimum"
    | "maximum"
    | "overlap"
    | "period"
    | "complete";
}
const raw = (id: string) =>
  id.replace(/^data:collection:/, "").replace(/^data:field:/, "");
function snapshot(source: Source) {
  const pending = source.status === "loading" || source.status === "error";
  return {
    rows:
      source.referenceRows?.rows ??
      (source.useMockData ? source.mockData : source.runtimeData) ??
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
): RelationDiagnostic[] {
  const result: RelationDiagnostic[] = [];
  const own = snapshot(source);
  const fields = source.schema ?? [];
  for (const field of fields) {
    const reference = fieldReferenceOf(field);
    const rules = reference?.constraints;
    if (!rules || !reference) continue;
    const emit = (
      row: string,
      code: RelationDiagnostic["code"],
      status: RelationDiagnostic["status"] = "violation",
    ) => result.push({ field: field.id ?? field.key, row, code, status });
    const target = targets.find(
      (t) => raw(t.id ?? "") === reference.collectionId,
    );
    const key = target?.schema?.find(
      (f) => raw(f.id ?? f.key) === reference.keyField,
    )?.key;
    const targetRows = target
      ? snapshot(target)
      : { rows: [], complete: false };
    const match = viewTargetMatch(
      { schema: viewRunSchema(target?.schema), rows: targetRows.rows },
      reference.keyField,
    );
    if (!match || !key) {
      emit("", "missing", "unknown");
      continue;
    }
    const targetKeys = new Set<string>();
    for (const item of targetRows.rows) {
      const value = (item as Record<string, unknown>)?.[key];
      if (value != null && value !== "") targetKeys.add(String(value));
    }
    if (rules.serverUnique) {
      for (const value of targetKeys)
        if (match(value).kind === "ambiguous") emit(value, "ambiguous");
    }
    const buckets = new Map<string, Record<string, unknown>[]>();
    const ownKey = fields.find((f) => f.id === source.keyField)?.key ?? "id";
    for (const item of own.rows) {
      const row = item as Record<string, unknown>;
      const id = String(row[ownKey] ?? "");
      const value = row[field.key];
      if (value == null || value === "") {
        if (rules.required) emit(id, "required");
        continue;
      }
      const valueKey = String(value);
      const kind = match(valueKey).kind;
      if (kind !== "row") {
        emit(
          id,
          kind === "ambiguous" ? "ambiguous" : "missing",
          kind === "ambiguous" || targetRows.complete ? "violation" : "unknown",
        );
        continue;
      }
      const bucket = buckets.get(valueKey) ?? [];
      bucket.push(row);
      buckets.set(valueKey, bucket);
    }
    for (const value of targetKeys) {
      if (match(value).kind !== "row") continue;
      const rows = buckets.get(value) ?? [];
      if (rules.max !== undefined && rows.length > rules.max)
        emit(value, "maximum");
      if (rules.min !== undefined && rows.length < rules.min)
        emit(value, "minimum", own.complete ? "violation" : "unknown");
      if (rules.noOverlap) {
        const period = source.periods?.find((p) => p.id === rules.noOverlap);
        const start = fields.find((f) => f.id === period?.start)?.key;
        const end = fields.find((f) => f.id === period?.end)?.key;
        if (!period || !start || !end) {
          emit(value, "period", "unknown");
          continue;
        }
        const spans = rows.map((r) =>
          periodSpanOf(r[start], r[end], {
            timeZone,
            endIncluded: period.endIncluded,
          }),
        );
        if (spans.some((s) => typeof s === "string"))
          emit(value, "period", "unknown");
        const valid = spans
          .filter((s) => typeof s !== "string")
          .sort((a, b) => a.start - b.start);
        let lastEnd = -Infinity;
        for (const span of valid) {
          if (span.start < lastEnd) {
            emit(value, "overlap");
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
