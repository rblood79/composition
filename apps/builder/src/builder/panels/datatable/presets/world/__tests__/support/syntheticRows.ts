/**
 * ADR-355 Phase 0 — rows that fit a built sample change's references and periods, for scale only:
 * they carry no business fact (a stock is not its documents' sum). The number of rows is what is
 * measured; a value's distribution here says nothing.
 */
import type { DataOp } from "@composition/shared";
import { isDerivedField } from "../../../../../../../../../../packages/shared/src/collections/derivedField";

type Create = Extract<DataOp, { op: "create_collection" }>;
const day = (offset: number) =>
  new Date(Date.UTC(2024, 0, 1) + offset * 86_400_000)
    .toISOString()
    .slice(0, 10);

export function withSyntheticRows(
  ops: readonly DataOp[],
  count: (table: string) => number,
): DataOp[] {
  const tables = ops as readonly Create[];
  const nameOf = (id: string) => id.slice(id.indexOf("-") + 1);
  const rowsOf = new Map(tables.map((op) => [op.id!, count(nameOf(op.id!))]));
  const keyOf = (id: string, index: number) =>
    `${nameOf(id)}-${String(index).padStart(4, "0")}`;
  return tables.map((op) => {
    const periodEnds = new Set(op.periods?.map((period) => period.end));
    const periodStarts = new Set(op.periods?.map((period) => period.start));
    const rows = Array.from({ length: rowsOf.get(op.id!)! }, (_, index) => {
      const row: Record<string, unknown> = {};
      for (const [at, field] of op.schema.entries()) {
        if (isDerivedField(field)) continue;
        if (field.id === op.keyField) row[field.key] = keyOf(op.id!, index);
        else if (field.reference) {
          const target = field.reference.collectionId;
          const size = rowsOf.get(target)!;
          if (field.reference.hierarchy) {
            // (A tree four wide: every parent stands before its children.)
            if (index > 0)
              row[field.key] = keyOf(target, Math.floor((index - 1) / 4));
          } else if (field.reference.constraints?.max === 1) {
            if (index < size) row[field.key] = keyOf(target, index);
          } else row[field.key] = keyOf(target, (index * 7 + at) % size);
          // (One row or more for each target: the first rows go round every target once.)
          if (field.reference.constraints?.min)
            row[field.key] = keyOf(target, index % size);
        } else if (field.sharedDefinition || field.key === "unit")
          // (One unit everywhere: a line never differs from its item's.)
          row[field.key] = "EA";
        else if (field.options) {
          const options = field.options.filter((option) => !option.inactive);
          row[field.key] = options[(index * 5 + at) % options.length]!.value;
        }
        // (No two rows of a table meet in time: 「no overlap」 holds whoever they are for.)
        else if (periodStarts.has(field.id!)) row[field.key] = day(index);
        else if (periodEnds.has(field.id!)) row[field.key] = day(index + 1);
        else if (field.type === "number")
          row[field.key] = 1 + ((index * 37 + at * 11) % 900);
        else if (field.type === "boolean") row[field.key] = index % 2 === 0;
        else if (field.type === "date") row[field.key] = day(index % 900);
        else if (field.type === "array") row[field.key] = [];
        else row[field.key] = `${String(field.label)} ${index}`;
      }
      return row;
    });
    return { ...op, rows };
  });
}
