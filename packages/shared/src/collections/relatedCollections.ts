/**
 * ADR-343 Decision 2 — the related lists of a collection: every other collection's reference field
 * that points at it, with the name the target calls that side (`reference.inverseLabel`, else the
 * referencing collection's name, else 「표 이름 · 필드 라벨」 when one collection holds more than one
 * reference to the target). Read at the moment of asking — never stored. The one calculation behind
 * the data-source 「관련 항목」 group and the 「참조하는 행 수」 choice.
 */
import { fieldReferenceOf } from "./fieldReference";

interface RelatedField {
  readonly id?: string;
  readonly key: string;
  readonly label?: string;
  readonly type?: string;
  readonly reference?: {
    readonly collectionId: string;
    readonly keyField: string;
    readonly inverseLabel?: string;
  };
}

interface RelatedSource {
  readonly id: string;
  readonly name: string;
  readonly schema: readonly RelatedField[];
}

export interface RelatedCollection {
  /** The referencing collection (its data id — no document prefix). */
  readonly collectionId: string;
  readonly collectionName: string;
  /** Its reference field — the related list's condition field. */
  readonly field: { readonly id: string; readonly key: string };
  /** The target's field the reference matches (the outer item's field a condition reads). */
  readonly keyFieldId: string;
  /** What the target calls the related list. */
  readonly name: string;
}

export function relatedCollectionsOf(
  collections: readonly RelatedSource[],
  target: { readonly id: string; readonly schema: readonly RelatedField[] },
): RelatedCollection[] {
  const found: RelatedCollection[] = [];
  for (const other of collections) {
    if (other.id === target.id) continue;
    const mine = other.schema.flatMap((field) => {
      const reference = fieldReferenceOf(field);
      return field.id &&
        reference?.collectionId === target.id &&
        target.schema.some((key) => key.id === reference.keyField)
        ? [{ field, reference }]
        : [];
    });
    for (const { field, reference } of mine)
      found.push({
        collectionId: other.id,
        collectionName: other.name,
        field: { id: field.id!, key: field.key },
        keyFieldId: reference.keyField,
        name:
          reference.inverseLabel ||
          (mine.length > 1
            ? `${other.name} · ${field.label || field.key}`
            : other.name),
      });
  }
  return found;
}
