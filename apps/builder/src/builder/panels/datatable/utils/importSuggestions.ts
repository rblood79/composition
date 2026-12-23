import type {
  DataField,
  DataTable,
} from "../../../../types/builder/data.types";
import { resolveFieldByKey } from "../../../../../../../packages/shared/src/collections/resolveBoundCollection";
import type { IntakeSource } from "../../../../../../../packages/shared/src/collections/intake/normalizeRows";
import type { DataFieldType } from "../../../../types/builder/data.types";
import type { ImportPlan } from "./importPlan";
export type ImportSuggestionTarget = Pick<
  DataTable,
  | "id"
  | "name"
  | "keyField"
  | "schema"
  | "mockData"
  | "runtimeData"
  | "useMockData"
>;
export interface ImportSuggestion {
  id: string;
  sourceKey: string;
  kind: "reference" | "options" | "audit" | "hierarchy";
  patch: Pick<DataField, "reference" | "options" | "role"> & {
    type?: "reference";
  };
  target?: string;
  matched?: number;
  missing?: number;
  empty?: number;
  duplicates?: number;
  sampled?: boolean;
}
/** The rows' own table: the source column that is its key, and the keys it holds already. */
export interface ImportOwnTable {
  readonly keyColumn: string;
  readonly keyFieldId: string;
  /** Empty for a table not made yet (`withOwnTable` fills it in). */
  readonly collectionId: string;
  readonly keys?: Iterable<unknown>;
}
/** How much of a column must name rows of its own table before it is offered as a hierarchy. */
const HIERARCHY_MATCH = 0.9;

/**
 * ADR-351 Decision 10 — the columns whose values are keys of the same rows: offered as a hierarchy,
 * never declared by themselves. A hierarchy has a top — an empty cell, or a row that names itself;
 * a column that repeats each row's own key (a copy · a running number) names no parent.
 */
function hierarchySuggestions(
  plan: ImportPlan,
  own: ImportOwnTable,
): ImportSuggestion[] {
  const text = (value: unknown) =>
    value === null || value === undefined ? "" : String(value);
  const keys = new Set([...(own.keys ?? [])].map(text));
  for (const row of plan.rows) keys.add(text(row[own.keyColumn]));
  keys.delete("");
  return plan.columns.flatMap(({ sourceKey }) => {
    if (sourceKey === own.keyColumn) return [];
    let matched = 0,
      missing = 0,
      empty = 0,
      self = 0;
    for (const row of plan.rows) {
      const value = text(row[sourceKey]);
      if (!value) empty += 1;
      else if (!keys.has(value)) missing += 1;
      else {
        matched += 1;
        if (value === text(row[own.keyColumn])) self += 1;
      }
    }
    if (
      matched === self ||
      empty + self === 0 ||
      matched / (matched + missing) < HIERARCHY_MATCH
    )
      return [];
    return [
      {
        id: `${sourceKey}:hierarchy`,
        sourceKey,
        kind: "hierarchy" as const,
        patch: {
          type: "reference" as const,
          reference: {
            collectionId: own.collectionId,
            keyField: own.keyFieldId,
            hierarchy: { name: sourceKey, kind: "other" as const },
          },
        },
        matched,
        missing,
        empty,
      },
    ];
  });
}

export function importSuggestions(
  plan: ImportPlan,
  targets: readonly ImportSuggestionTarget[],
  own?: ImportOwnTable,
): ImportSuggestion[] {
  const out: ImportSuggestion[] = own ? hierarchySuggestions(plan, own) : [];
  for (const col of plan.columns) {
    const sourceKey = col.sourceKey;
    if (/_ID$/i.test(sourceKey))
      for (const target of targets) {
        const key =
          target.schema.find((f) => f.id === target.keyField) ??
          resolveFieldByKey(target.schema, "id");
        if (!key) continue;
        const rows = target.useMockData
          ? (target.mockData ?? [])
          : (target.runtimeData ?? []);
        const counts = new Map<string, number>();
        for (const row of rows)
          if (row[key.key] != null && row[key.key] !== "") {
            const value = String(row[key.key]);
            counts.set(value, (counts.get(value) ?? 0) + 1);
          }
        let matched = 0,
          missing = 0,
          empty = 0;
        for (const row of plan.rows) {
          const value = row[sourceKey];
          if (value == null || value === "") empty++;
          else if (counts.has(String(value))) matched++;
          else missing++;
        }
        out.push({
          id: `${sourceKey}:reference:${target.id}`,
          sourceKey,
          kind: "reference",
          target: target.name,
          patch: {
            type: "reference",
            reference: { collectionId: target.id, keyField: key.id ?? key.key },
          },
          matched,
          missing,
          empty,
          duplicates: [...counts.values()].filter((n) => n > 1).length,
          sampled: !target.useMockData,
        });
      }
    if (/_CD$/i.test(sourceKey)) {
      const labelKey = sourceKey.replace(/_CD$/i, "_NM");
      const labels = new Map<string | number, string>();
      let valid = true;
      for (const row of plan.rows) {
        const value = row[sourceKey],
          label = row[labelKey];
        if (
          (typeof value !== "string" && typeof value !== "number") ||
          typeof label !== "string" ||
          !label
        ) {
          valid = false;
          break;
        }
        if (labels.has(value) && labels.get(value) !== label) {
          valid = false;
          break;
        }
        labels.set(value, label);
      }
      if (valid && labels.size && labels.size <= 200)
        out.push({
          id: `${sourceKey}:options`,
          sourceKey,
          kind: "options",
          patch: {
            options: [...labels].map(([value, label]) => ({ value, label })),
          },
        });
    }
    if (/^(CREATED|UPDATED|MODIFIED)_(AT|BY|DATE|USER)$/i.test(sourceKey))
      out.push({
        id: `${sourceKey}:audit`,
        sourceKey,
        kind: "audit",
        patch: { role: "audit" },
      });
  }
  return out;
}

/** A plan made of the columns alone (new table · schema file) — the rows judge the match rate. */
export function importPlanOfColumns(
  columns: readonly { key: string; type: DataFieldType }[],
  rows: readonly Record<string, unknown>[],
  source: IntakeSource,
): ImportPlan {
  return {
    columns: columns.map(({ key, type }) => ({
      sourceKey: key,
      targetKey: key,
      type,
      action: "new" as const,
    })),
    rows: [...rows],
    rowCount: rows.length,
    source,
  };
}

type OptionsPatch = NonNullable<ImportSuggestion["patch"]["options"]>;

/**
 * The choices' values in the column's own type — a stored value must be the field's type
 * (a number column's choices are numbers, a text column's are text). `undefined` when they cannot be.
 */
function optionsOfType(
  options: OptionsPatch,
  type: DataFieldType,
): OptionsPatch | undefined {
  let out: OptionsPatch;
  if (type === "string")
    out = options.map((option) => ({ ...option, value: String(option.value) }));
  else if (type === "number") {
    out = [];
    for (const option of options) {
      const value =
        typeof option.value === "number" ? option.value : Number(option.value);
      // (A text code that does not survive the number — `010` — is not a number code.)
      if (
        !Number.isFinite(value) ||
        (typeof option.value === "string" &&
          String(value) !== option.value.trim())
      )
        return undefined;
      out.push({ ...option, value });
    }
  } else return undefined;
  return new Set(out.map((option) => option.value)).size === out.length
    ? out
    : undefined;
}

/**
 * What accepting the suggestion writes into this field as it is chosen now, or `undefined` when it
 * cannot apply: a reference takes only a plain number or text column (never one that reads a
 * notation), choices take the column's own type.
 */
export function importSuggestionPatch(
  item: ImportSuggestion,
  field: Pick<DataField, "type" | "options" | "encoding" | "format">,
): ImportSuggestion["patch"] | undefined {
  if (item.kind === "audit") return item.patch;
  if (item.kind === "options") {
    const options = item.patch.options
      ? optionsOfType(item.patch.options, field.type)
      : undefined;
    return options && !field.encoding ? { options } : undefined;
  }
  return !field.options &&
    !field.encoding &&
    !field.format &&
    (field.type === "number" || field.type === "string")
    ? item.patch
    : undefined;
}

export function importSuggestionApplies(
  item: ImportSuggestion,
  field: Pick<DataField, "type" | "options" | "encoding" | "format">,
): boolean {
  return importSuggestionPatch(item, field) !== undefined;
}

/** The field with the accepted suggestion's patch (unchanged when none · not applicable). */
export function applyImportSuggestion<
  T extends Pick<DataField, "type" | "options" | "encoding" | "format">,
>(field: T, item: ImportSuggestion | undefined): T {
  const patch = item && importSuggestionPatch(item, field);
  return patch ? { ...field, ...patch } : field;
}

/** One line the author reads to choose — the match rate when the rows are there. */
export function importSuggestionLabel(
  item: ImportSuggestion,
  dt: (key: string, params?: Record<string, string | number>) => string,
): string {
  if (item.kind === "options") return dt("importSuggestionOptions");
  if (item.kind === "audit") return dt("importSuggestionAudit");
  const matched = item.matched ?? 0;
  const missing = item.missing ?? 0;
  if (item.kind === "hierarchy")
    return dt("importHierarchy", {
      percent: Math.round((100 * matched) / Math.max(1, matched + missing)),
      matched,
    });
  if (matched + missing + (item.empty ?? 0) === 0)
    return (item.target ?? "") + " · " + dt("schemaNoSamples");
  return dt("importReference", {
    target: item.target ?? "",
    matched,
    missing,
    duplicates: item.duplicates ?? 0,
    percent: Math.round((100 * matched) / Math.max(1, matched + missing)),
    sampled: item.sampled ? 1 : 0,
  });
}
