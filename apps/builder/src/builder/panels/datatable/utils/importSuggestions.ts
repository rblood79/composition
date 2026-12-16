import type {
  DataField,
  DataTable,
} from "../../../../types/builder/data.types";
import { resolveFieldByKey } from "../../../../../../../packages/shared/src/collections/resolveBoundCollection";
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
  kind: "reference" | "options" | "audit";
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
export function importSuggestions(
  plan: ImportPlan,
  targets: readonly ImportSuggestionTarget[],
): ImportSuggestion[] {
  const out: ImportSuggestion[] = [];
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
