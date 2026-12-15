/**
 * ADR-338 Decision 1 — what a data field points at: the one answer every reader of a reference
 * takes. A reference field's stored target (`DataField.reference`) or, for a page field (a 「Page」
 * column · the Pages collection's parent — `isPageField`), the Pages system collection (it stores
 * none — ADR-337 사용자 결정 4). The ids come in one form: the
 * collection's data id and the key field's id, both without their document prefix (a stored
 * reference holds them with or without it). Reading `field.reference` elsewhere misses the Page
 * fields — `adr338OneReference.static.test.ts`.
 */
import { isPageField, PAGE_FIELD_REFERENCE } from "./pageField";

export interface FieldReference {
  /** The target collection's data id (`teams` — no `data:collection:`). */
  readonly collectionId: string;
  /** The target's field whose value the cell holds (its id — no `data:field:`). */
  readonly keyField: string;
  /** ADR-343 — the target's name for the other side of the reference (absent = none given). */
  readonly inverseLabel?: string;
  readonly constraints?: import("./relationConstraints").RelationConstraints;
}

interface ReferenceFieldLike {
  readonly id?: string;
  readonly type?: string;
  readonly reference?: {
    readonly collectionId: string;
    readonly keyField: string;
    readonly inverseLabel?: string;
    readonly constraints?: import("./relationConstraints").RelationConstraints;
  };
}

const read = new WeakMap<object, FieldReference>();

/** The field's target; undefined = it points at nothing. */
export function fieldReferenceOf(
  field: ReferenceFieldLike | null | undefined,
): FieldReference | undefined {
  const stored =
    field?.reference ??
    (field && isPageField(field) ? PAGE_FIELD_REFERENCE : undefined);
  if (!stored?.collectionId) return undefined;
  let reference = read.get(stored);
  if (!reference)
    read.set(
      stored,
      (reference = Object.freeze({
        collectionId: stored.collectionId.replace(/^data:collection:/, ""),
        keyField: stored.keyField.replace(/^data:field:/, ""),
        ...("constraints" in stored && stored.constraints
          ? { constraints: stored.constraints }
          : {}),
        ...((stored as { inverseLabel?: string }).inverseLabel
          ? { inverseLabel: (stored as { inverseLabel?: string }).inverseLabel }
          : {}),
      })),
    );
  return reference;
}
