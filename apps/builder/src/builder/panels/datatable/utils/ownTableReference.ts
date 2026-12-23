import { newFieldId } from "../../../../utils/data/normalizeCollection";
import type { DataField } from "../../../../types/builder/data.types";

/**
 * A new table's schema whose hierarchies name the table before it has an id (a preset's): their
 * reference takes the id the table is made with.
 */
export function withOwnTable<F extends DataField>(
  schema: readonly F[],
  collectionId: string,
): F[] {
  return schema.map((field) =>
    field.reference?.hierarchy && !field.reference.collectionId
      ? { ...field, reference: { ...field.reference, collectionId } }
      : field,
  );
}

/** ADR-313 — the schema with ids, and the key field's id when a column was chosen. */
export function withKeyField(
  schema: DataField[],
  keyColumn: string | null,
): { schema: DataField[]; keyField?: string } {
  const withIds = schema.map((field) => ({ ...field, id: newFieldId() }));
  // (A column key → the new field's id — the schema was made from those columns just now.)
  const key = keyColumn
    ? new Map(withIds.map((field) => [field.key, field.id])).get(keyColumn)
    : undefined;
  // (ADR-351 — an accepted hierarchy goes by the key: the column it was judged by, by its new id.)
  const own = withIds.find((field) => field.reference?.hierarchy);
  const keyField =
    key ??
    (own
      ? withIds.find((field) => field.key === own.reference!.keyField)?.id
      : undefined);
  return {
    schema: withIds.map((field) =>
      field.reference?.hierarchy && keyField
        ? { ...field, reference: { ...field.reference, keyField } }
        : field,
    ),
    ...(keyField ? { keyField } : {}),
  };
}
